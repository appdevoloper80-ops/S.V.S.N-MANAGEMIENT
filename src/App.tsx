import React, { useState, useEffect, createContext, useContext, useMemo, useCallback } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, Navigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  School, 
  Calendar,
  UserCircle, 
  Lock, 
  ChevronRight, 
  LogOut, 
  Settings, 
  Users, 
  BookOpen, 
  Award, 
  Plus, 
  Trash2, 
  Edit3,
  Filter,
  CheckCircle2,
  AlertCircle,
  X,
  Menu,
  Printer,
  Trophy,
  Medal,
  Star,
  Search,
  Database,
  Box,
  ShieldCheck,
  Fingerprint,
  Cpu,
  Zap,
  Activity,
  Globe,
  Wifi,
  Eye,
  Key,
  TrendingUp,
  BarChart3
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { clsx, type ClassValue } from "clsx";
import AttendanceView from './components/AttendanceView';
import { twMerge } from "tailwind-merge";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend,
  AreaChart,
  Area
} from 'recharts';

// --- Utilities ---
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Types ---
export type BranchType = 'Techno' | 'Olympiad' | 'Smart Kidz' | 'CBSE';
export type UserRole = 'HEAD' | 'TEACHER' | 'STUDENT';

export interface User {
  id: string;
  username: string;
  role: UserRole;
  branch?: BranchType;
  name: string;
  class?: string;
  section?: string;
}

export interface Student extends User {
  role: 'STUDENT';
  marks: Record<string, Record<string, number>>;
  passwordPlain?: string;
}

export interface Teacher extends User {
  role: 'TEACHER';
  assignedClasses: { class: string; section: string }[];
}

export interface AuthResponse {
  user: User;
  token: string;
}

// --- Constants ---
export const BRANCHES: { id: BranchType; name: string; grades: string[]; color: string; icon: any }[] = [
  { id: 'Techno', name: 'Techno School', grades: ['LKG', 'UKG', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th'], color: 'from-blue-900 to-indigo-900', icon: BookOpen },
  { id: 'Olympiad', name: 'Olympiad School', grades: ['6th', '7th', '8th', '9th', '10th'], color: 'from-amber-700 to-yellow-900', icon: Award },
  { id: 'Smart Kidz', name: 'Smart Kidz', grades: ['LKG', 'UKG', '1st', '2nd', '3rd', '4th', '5th'], color: 'from-emerald-800 to-teal-900', icon: School },
  { id: 'CBSE', name: 'CBSE School', grades: ['LKG', 'UKG', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th'], color: 'from-slate-800 to-navy-900', icon: UserCircle },
];

export const SECTIONS = ['A', 'B', 'C', 'D'];
export const EXAMS = ["FA1", "FA2", "FA3", "FA4", "SA1", "SA2"];

export const BRANCH_SUBJECTS: Record<BranchType, string[]> = {
  'Smart Kidz': ['Telugu', 'Hindi', 'English', 'Maths', 'Science', 'Social', 'GK', 'Computer'],
  'Techno': ['Telugu', 'Hindi', 'English', 'Maths', 'Science', 'Social', 'IIT Maths', 'IIT Biology', 'IIT Physics', 'IIT Chemistry'],
  'Olympiad': ['Telugu', 'Hindi', 'English', 'Maths', 'Science', 'Social', 'IIT Maths', 'IIT Biology', 'IIT Physics', 'IIT Chemistry'],
  'CBSE': ['Telugu', 'Hindi', 'English', 'Maths', 'Science', 'Social', 'IIT Maths', 'IIT Biology', 'IIT Physics', 'IIT Chemistry'],
};

// --- API Service ---
const API_BASE_URL = import.meta.env.VITE_API_URL || (
  (window as any).Capacitor 
    ? 'https://ais-dev-ujwqwrtwcsjksyzwm3xfke-145891928143.asia-southeast1.run.app' 
    : (window.location.origin.includes('localhost') ? 'http://localhost:3000' : window.location.origin)
);

export const fetchApi = async (path: string, options: RequestInit = {}) => {
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  const token = localStorage.getItem('token');

  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };

  try {
    const response = await fetch(url, { ...options, headers });
    return response;
  } catch (error) {
    console.error(`Network error reaching ${url}:`, error);
    // Return a fake response that callers can handle as !ok
    return {
      ok: false,
      status: 503,
      json: async () => ({ message: "Service unavailable or network disconnect detected." })
    } as Response;
  }
};

/**
 * Android Studio Inspired Architecture:
 * - src/domain: Business logic constants & types
 * - src/data: Network repositories & API services
 * - src/ui: Reusable M3 UI components & Screens
 */

// --- Context ---
interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAuthReady: boolean;
  examConfigs: Record<string, number>;
  students: Student[];
  refreshData: () => Promise<void>;
  logout: () => void;
  login: (user: User, token: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

// --- Auth Provider ---
export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [examConfigs, setExamConfigs] = useState<Record<string, number>>({});
  const [students, setStudents] = useState<Student[]>([]);

  const refreshData = React.useCallback(async () => {
    if (!localStorage.getItem('token')) return;
    try {
      const examRes = await fetchApi('/api/exams/config');
      if (examRes.ok) setExamConfigs(await examRes.json());

      const meRes = await fetchApi('/api/auth/me');
      if (meRes.ok) {
        const freshUser = await meRes.json();
        setUser(freshUser);
        localStorage.setItem('user', JSON.stringify(freshUser));
        
        if (freshUser.role === 'HEAD' || freshUser.role === 'TEACHER') {
          const studentRes = await fetchApi('/api/students');
          if (studentRes.ok) setStudents(await studentRes.json());
        }
      }
    } catch (error) {
      console.error("Error refreshing data:", error);
    }
  }, []);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    if (storedUser && token) {
      setUser(JSON.parse(storedUser));
    }
    setIsAuthReady(true);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (localStorage.getItem('token')) {
      refreshData();
    }
  }, []);

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };

  const login = (userData: User, token: string) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);
  };

  return (
    <AuthContext.Provider value={{ user, loading, isAuthReady, examConfigs, students, refreshData, logout, login }}>
      {children}
    </AuthContext.Provider>
  );
};

// --- Components ---

const GlassCard = React.memo(({ children, className, onClick, hover = true, ...props }: any) => {
  const hasPadding = className && (
    className.includes('p-') || 
    className.includes('px-') || 
    className.includes('py-')
  );
  return (
    <motion.div 
      whileHover={onClick && hover ? { 
        scale: 1.01, 
        transition: { type: "spring", stiffness: 300, damping: 20 }
      } : {}}
      whileTap={onClick && hover ? { scale: 0.99 } : {}}
      onClick={onClick}
      className={cn(
        "relative bg-white/[0.03] backdrop-blur-2xl border border-white/10 rounded-[2.5rem] shadow-[0_15px_30px_rgba(0,0,0,0.4)] inner-glow group/glass scanline overflow-hidden",
        !hasPadding && "p-6",
        onClick && "cursor-pointer",
        className
      )}
      {...props}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-white/[0.08] to-transparent pointer-events-none" />
      <div className="absolute -inset-full bg-gradient-to-tr from-transparent via-white/5 to-transparent rotate-45 translate-x-[-100%] group-hover/glass:translate-x-[100%] transition-transform duration-1000 ease-in-out" />
      <div className="relative z-10 h-full">
        {children}
      </div>
    </motion.div>
  );
});

const Button = React.memo(({ children, className, variant = 'primary', ...props }: any) => {
  const variants = {
    primary: "bg-blue-600/90 text-white hover:bg-blue-500 shadow-[0_0_20px_-5px_rgba(37,99,235,0.4)]",
    gold: "bg-gold text-black font-black hover:bg-gold-light shadow-[0_0_20px_-5px_rgba(255,184,0,0.5)] uppercase tracking-[0.1em]",
    outline: "border border-white/20 text-white hover:bg-white/5 backdrop-blur-sm",
    ghost: "text-text-secondary hover:text-white hover:bg-white/5",
    danger: "bg-red-500/90 text-white hover:bg-red-400 shadow-[0_0_20px_-5px_rgba(239,68,68,0.4)]"
  };
  return (
    <button 
      className={cn("px-8 py-4 rounded-2xl font-bold transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2", variants[variant as keyof typeof variants], className)}
      {...props}
    >
      {children}
    </button>
  );
});

const Input = React.memo(({ label, icon: Icon, ...props }: any) => (
  <div className="space-y-2">
    {label && <label className="text-[10px] font-black text-text-secondary ml-4 uppercase tracking-[0.2em]">{label}</label>}
    <div className="relative group">
      {Icon && <Icon className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/50 group-focus-within:text-gold transition-colors" />}
      <input 
        className={cn(
          "w-full bg-black/40 border border-white/20 rounded-2xl py-4 text-white placeholder:text-white/20 focus:outline-none focus:border-gold/50 focus:ring-4 focus:ring-gold/5 transition-all",
          Icon ? "pl-14 pr-6" : "px-6"
        )}
        {...props}
      />
    </div>
  </div>
));

// --- Pages ---

const LandingPage = () => {
  const navigate = useNavigate();
  const { logout } = useAuth();

  useEffect(() => {
    logout();
  }, [logout]);

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background Layers */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(0,240,255,0.08),transparent_50%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.01)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.01)_1px,transparent_1px)] bg-[size:100px_100px]" />
      
      <motion.div 
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-lg space-y-16 relative z-10"
      >
        <div className="text-center space-y-8">
          <motion.div 
            animate={{ 
              scale: [1, 1.05, 1],
            }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
            className="w-28 h-28 bg-surface-variant/40 border border-gold/25 rounded-[2.5rem] mx-auto flex items-center justify-center shadow-[0_20px_40px_rgba(255,184,0,0.15)] inner-glow relative"
          >
            <div className="absolute inset-0 bg-gold/5 blur-xl rounded-full" />
            <img src="/logo.svg" alt="Logo" className="w-16 h-16 relative z-10 drop-shadow-[0_0_10px_rgba(255,184,0,0.4)]" referrerPolicy="no-referrer" />
          </motion.div>
          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl font-display font-black text-white uppercase tracking-tighter leading-none italic [text-shadow:0_10px_20px_rgba(0,0,0,0.5)]">
              S.V.S.N Siddhartha 
              <span className="block text-gold glow-text">Institutions</span>
            </h1>
            <div className="flex items-center justify-center gap-4">
              <div className="h-[2px] w-12 bg-gradient-to-r from-transparent via-gold/50 to-transparent" />
              <p className="text-gold text-[11px] uppercase font-black tracking-[0.4em] animate-pulse">S.V.S.N INSTITUTIONS // HUB</p>
              <div className="h-[2px] w-12 bg-gradient-to-r from-transparent via-gold/50 to-transparent" />
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
            {BRANCHES.map((branch, idx) => (
              <motion.div
                key={branch.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + (idx * 0.1), duration: 0.6 }}
              >
                <GlassCard
                  onClick={() => navigate(`/login/${branch.id}?role=STUDENT`)}
                  className="p-8 border-white/5 hover:border-hologram/40 group h-full transition-all duration-500 hover:bg-hologram/5"
                >
                  <div className="space-y-6">
                    <div className="w-14 h-14 bg-white/5 rounded-2xl flex items-center justify-center group-hover:text-gold group-hover:bg-gold/10 group-hover:scale-105 transition-all duration-500 shadow-inner">
                      <branch.icon className="w-7 h-7" />
                    </div>
                    <div>
                      <h3 className="font-display font-black text-lg text-white leading-tight uppercase group-hover:tracking-wider transition-all">{branch.name}</h3>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse shadow-emerald-glow" />
                        <p className="text-[10px] text-emerald-500 uppercase tracking-widest font-black">System Ready</p>
                      </div>
                    </div>
                  </div>
                </GlassCard>
              </motion.div>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-center gap-4 text-center">
            <div className="h-px w-full max-w-[200px] bg-gradient-to-r from-transparent via-white/10 to-transparent" />
            <p className="text-[9px] text-text-muted uppercase tracking-[0.5em] font-black italic">
               SECURE CONNECTION // SCHOOL SERVER
            </p>
        </div>
      </motion.div>
    </div>
  );
};

const ActualLoginPage = () => {
  const { branchId } = useParams();
  const [searchParams] = React.useMemo(() => [new URLSearchParams(window.location.search)], []);
  const navigate = useNavigate();
  const { user, login } = useAuth();
  
  // States
  const [role, setRole] = useState<UserRole>((searchParams.get('role') as UserRole) || 'STUDENT');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const availableRoles: UserRole[] = ['STUDENT', 'TEACHER', 'HEAD'];

  useEffect(() => {
    if (user) navigate('/dashboard');
  }, [user, navigate]);

  const handleStandardLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    try {
      const response = await fetchApi('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password, role, branch: branchId })
      });

      const data = await response.json();
      if (response.ok) {
        localStorage.setItem('branch', branchId || 'Techno');
        login(data.user, data.token);
        navigate('/dashboard');
      } else {
        setError(data.message || 'Identity rejected');
      }
    } catch (err) {
      setError('Connection failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background Layers */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(0,184,255,0.05),transparent_70%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:40px_40px] opacity-20" />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md relative z-10"
      >
        <div className="text-center mb-12">
          <button 
            onClick={() => navigate('/')} 
            className="group inline-flex items-center gap-3 text-text-muted hover:text-white mb-8 px-5 py-2.5 rounded-2xl hover:bg-white/5 border border-transparent hover:border-white/10 transition-all outline-none"
          >
            <ChevronRight className="w-4 h-4 rotate-180 group-hover:-translate-x-1 transition-transform" />
            <span className="text-[10px] uppercase font-black tracking-[0.3em]">School Hub</span>
          </button>
          
          <motion.div 
            animate={{ 
                scale: [1, 1.05, 1],
            }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
            className="w-20 h-20 bg-surface-variant border border-gold/30 rounded-3xl mx-auto flex items-center justify-center shadow-[0_0_30px_rgba(255,184,0,0.15)] mb-6 inner-glow relative"
          >
            <School className="w-12 h-12 text-gold drop-shadow-[0_0_10px_rgba(255,184,0,0.4)]" />
          </motion.div>
          
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-display font-black uppercase tracking-tighter text-white">
                {branchId} <span className="text-gold glow-text">Portal</span>
            </h2>
            <div className="flex items-center justify-center gap-3">
                <span className="h-0.5 w-6 bg-hologram/40" />
                <p className="text-hologram text-[11px] font-black uppercase tracking-[0.3em] font-sans">Access Granted</p>
                <span className="h-0.5 w-6 bg-hologram/40" />
            </div>
          </div>
        </div>

        <GlassCard className={cn(
            "p-10 border-white/10 bg-white/[0.04] scanline shadow-[0_25px_50px_rgba(0,0,0,0.6)]",
            role === 'HEAD' && "border-gold/30 bg-gold/[0.02]"
        )} hover={false}>
            <div className="space-y-10">
            <div className="flex bg-black/50 rounded-[2.5rem] p-1.5 border border-white/20 shadow-inner">
                {availableRoles.map((r) => (
                  <button
                    key={r}
                    onClick={() => {
                        setRole(r);
                        setError('');
                    }}
                    className={cn(
                      "flex-1 py-4 rounded-[2rem] text-[11px] font-black uppercase transition-all tracking-[0.2em] relative overflow-hidden",
                      role === r 
                        ? "bg-white/10 text-white shadow-[0_10px_30px_rgba(0,0,10,0.5)] border border-white/10" 
                        : "text-white/40 hover:text-white"
                    )}
                  >
                    {role === r && <motion.div layoutId="role-bg" className="absolute inset-0 bg-gradient-to-t from-gold/5 top-transparent" />}
                    <span className="relative z-10">{r === 'HEAD' ? 'Principal' : r === 'TEACHER' ? 'Teacher' : 'Student'}</span>
                  </button>
                ))}
              </div>

                <form onSubmit={handleStandardLogin} className="space-y-8">
                  <Input 
                    label="Username" 
                    icon={Fingerprint}
                    value={username}
                    onChange={(e: any) => setUsername(e.target.value)}
                    placeholder="Enter your ID"
                    required
                  />
                  <Input 
                    label="Password" 
                    type="password"
                    icon={Lock}
                    value={password}
                    onChange={(e: any) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                  />

                  {error && (
                    <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="bg-red-500/10 p-4 rounded-3xl border border-red-500/20 text-center">
                      <p className="text-red-400 text-[10px] font-black uppercase tracking-widest">{error}</p>
                    </motion.div>
                  )}

                  <Button type="submit" variant="gold" className="w-full h-20 rounded-[2rem]" disabled={loading}>
                    {loading ? "Logging in..." : "Login to Portal"}
                  </Button>
                </form>
            </div>
        </GlassCard>

        <div className="mt-12 flex items-center justify-between px-6">
            <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                <span className="text-[8px] text-emerald-500/80 font-black uppercase tracking-[0.3em]">SECURE SYSTEM</span>
            </div>
            <p className="text-[8px] text-text-muted uppercase font-black tracking-[0.3em]">
               School Management System V4.0
            </p>
        </div>
      </motion.div>
    </div>
  );
};

// --- Dashboard ---

const WelcomeDashboard = React.memo(({ students, branch }: { students: Student[], branch: BranchType }) => {
  const stats = useMemo(() => {
    const total = students.length;
    const highPerf = students.filter(s => {
      const allMarks = Object.values(s.marks || {}).flatMap(m => Object.values(m));
      const avg = allMarks.length > 0 ? allMarks.reduce((a, b) => a + b, 0) / allMarks.length : 0;
      return avg >= 80;
    }).length;
    return { total, highPerf };
  }, [students]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-10">
      <GlassCard className="p-5 sm:p-8 lg:p-10 group overflow-visible transition-all duration-500 hover:bg-white/[0.06] border-white/5 hover:border-hologram/30">
        <div className="absolute -top-10 -right-10 w-40 h-40 bg-hologram/10 rounded-full blur-[80px] group-hover:bg-hologram/20 transition-all duration-700" />
        <div className="relative z-10">
            <div className="flex items-center justify-between mb-8">
                <p className="text-[10px] font-black uppercase tracking-wider text-hologram/60">Total Students</p>
                <div className="p-3 bg-hologram/10 rounded-2xl">
                    <Users className="w-5 h-5 text-hologram" />
                </div>
            </div>
            <div className="flex items-end gap-3 mb-6">
              <span className="text-4xl sm:text-5xl font-display font-black text-white italic tracking-tighter drop-shadow-xl">{stats.total}</span>
              <span className="text-hologram/40 font-black uppercase text-[10px] mb-3 tracking-wider">Students</span>
            </div>
            <div className="space-y-4">
                <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden">
                    <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: "100%" }}
                        transition={{ duration: 2, delay: 0.5 }}
                        className="h-full bg-gradient-to-r from-hologram to-transparent" 
                    />
                </div>
                <p className="text-[9px] text-zinc-500 uppercase font-black tracking-widest leading-relaxed">Total students officially enrolled in this school block.</p>
            </div>
        </div>
      </GlassCard>

      <GlassCard className="p-5 sm:p-8 lg:p-10 group overflow-visible transition-all duration-500 hover:bg-gold/5 border-white/5 hover:border-gold/30">
        <div className="absolute -top-10 -right-10 w-40 h-40 bg-gold/10 rounded-full blur-[80px] group-hover:bg-gold/20 transition-all duration-700" />
        <div className="relative z-10">
            <div className="flex items-center justify-between mb-8">
                <p className="text-[10px] font-black uppercase tracking-wider text-gold/60">Top Performers</p>
                <div className="p-3 bg-gold/10 rounded-2xl">
                    <Trophy className="w-5 h-5 text-gold" />
                </div>
            </div>
            <div className="flex items-end gap-4 mb-6">
              <span className="text-4xl sm:text-5xl font-display font-black text-gold italic tracking-tighter drop-shadow-xl">{stats.highPerf}</span>
              <div className="mb-3">
                  <span className="block text-gold/40 font-black uppercase text-[10px] tracking-wider">Rankers</span>
                  <span className="text-[8px] text-emerald-500 font-black uppercase">+12% Since Last term</span>
              </div>
            </div>
            <div className="space-y-4">
                <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden">
                    <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${(stats.highPerf / (stats.total || 1)) * 100}%` }}
                        transition={{ duration: 2, delay: 0.7 }}
                        className="h-full bg-gradient-to-r from-gold to-transparent" 
                    />
                </div>
                <p className="text-[9px] text-zinc-500 uppercase font-black tracking-widest leading-relaxed">Total outstanding rankers with marks above 80%.</p>
            </div>
        </div>
      </GlassCard>

      <GlassCard className="p-5 sm:p-8 lg:p-10 group overflow-visible transition-all duration-500 hover:bg-blue-600/5 border-white/5 hover:border-blue-400/30">
        <div className="absolute -top-10 -right-10 w-40 h-40 bg-blue-400/10 rounded-full blur-[80px] group-hover:bg-blue-400/20 transition-all duration-700" />
        <div className="relative z-10">
            <div className="flex items-center justify-between mb-8">
                <p className="text-[10px] font-black uppercase tracking-wider text-blue-400/60">School Network</p>
                <div className="p-3 bg-blue-400/10 rounded-2xl">
                    <ShieldCheck className="w-5 h-5 text-blue-400" />
                </div>
            </div>
            <div className="flex items-end gap-4 mb-6">
              <span className="text-4xl sm:text-5xl font-display font-black text-blue-400 italic tracking-tighter drop-shadow-xl">ACTIVE</span>
              <div className="mb-3">
                  <span className="block text-blue-400/40 font-black uppercase text-[10px] tracking-wider">Status</span>
                  <span className="text-[8px] text-blue-400 font-black uppercase tracking-wider">Online</span>
              </div>
            </div>
            <div className="space-y-4">
                <div className="flex gap-1">
                    {[...Array(12)].map((_, i) => (
                        <div key={i} className="h-1 flex-1 bg-blue-400/20 rounded-full overflow-hidden">
                            <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 1 + (i * 0.1) }} className="h-full bg-blue-400 origin-left" />
                        </div>
                    ))}
                </div>
                <p className="text-[9px] text-zinc-500 uppercase font-black tracking-widest leading-relaxed">Our educational databases and parent networks are online and active.</p>
            </div>
        </div>
      </GlassCard>
    </div>
  );
});

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, students, examConfigs, loading, isAuthReady, logout } = useAuth();
  const [currentBranch, setCurrentBranch] = useState<BranchType>((localStorage.getItem('branch') as BranchType) || 'Techno');
  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [activeTab, setActiveTab] = useState<'DASHBOARD' | 'STUDENTS' | 'CERTIFICATES' | 'REPORTS' | 'MANAGEMENT' | 'EXAM_CONFIG' | 'CERT_CONFIG' | 'ATTENDANCE'>('DASHBOARD');
  const [studentCert, setStudentCert] = useState<Student | null>(null);
  const [showExamConfig, setShowExamConfig] = useState(false);
  const [showCertConfig, setShowCertConfig] = useState(false);

  useEffect(() => {
    const handleViewCert = (e: any) => setStudentCert(e.detail);
    window.addEventListener('view-cert', handleViewCert);
    return () => window.removeEventListener('view-cert', handleViewCert);
  }, []);

  useEffect(() => {
    if (isAuthReady && !user) navigate('/');
    const storedBranch = localStorage.getItem('branch') as BranchType;
    if (storedBranch) setCurrentBranch(storedBranch);
  }, [isAuthReady, user, navigate]);

  const handleBranchChange = (newBranch: BranchType) => {
    setCurrentBranch(newBranch);
    localStorage.setItem('branch', newBranch);
  };

  const branchStudents = useMemo(() => students.filter(s => s.branch === currentBranch), [students, currentBranch]);

  const menuItems = [
    { id: 'DASHBOARD', label: 'Dashboard', icon: School },
    { id: 'STUDENTS', label: 'Students & Grades', icon: Users, roles: ['HEAD', 'TEACHER'] },
    { id: 'ATTENDANCE', label: 'Attendance Tracker', icon: Calendar, roles: ['HEAD', 'TEACHER'] },
    { id: 'CERTIFICATES', label: 'Certificates & Achievements', icon: Award },
    { id: 'EXAM_CONFIG', label: 'Configure Exams', icon: Cpu, roles: ['HEAD', 'TEACHER'], action: () => setShowExamConfig(true) },
    { id: 'CERT_CONFIG', label: 'School Settings', icon: Zap, roles: ['HEAD'], action: () => setShowCertConfig(true) }
  ];

  if (loading || !isAuthReady) return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center gap-6">
      <div className="w-16 h-16 border-2 border-gold/10 border-t-gold rounded-full animate-spin shadow-gold-glow" />
      <p className="text-[10px] uppercase font-black tracking-[0.5em] text-gold animate-pulse">Establishing Connection</p>
    </div>
  );
  
  if (!user) return null;
  const subjects = BRANCH_SUBJECTS[user.branch || 'Techno'] || [];

  return (
    <div className="min-h-screen bg-surface text-white flex flex-col md:flex-row relative">
      <aside className="hidden md:flex w-80 bg-surface-raised/40 backdrop-blur-3xl border-r border-white/10 p-8 flex-col shadow-[15px_0_30px_rgba(0,0,0,0.4)] relative z-40">
        <div className="absolute inset-0 bg-gradient-to-b from-gold/5 via-transparent to-transparent pointer-events-none" />
        <div className="flex items-center gap-4 mb-16 px-2">
          <motion.div 
            whileHover={{ scale: 1.05 }}
            transition={{ duration: 0.3 }}
            className="w-14 h-14 bg-white/5 border border-gold/40 rounded-2xl flex items-center justify-center shadow-[0_0_20px_rgba(255,184,0,0.2)] inner-glow"
          >
            <School className="w-10 h-10 text-gold" />
          </motion.div>
          <div className="flex-1 min-w-0">
            <h1 className="font-display font-black text-sm uppercase tracking-tighter text-white leading-tight mb-1">S.V.S.N <span className="text-gold">Siddhartha</span></h1>
            {user.role === 'STUDENT' ? (
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full shadow-emerald-glow animate-pulse" />
                <p className="text-[8px] text-white/60 uppercase tracking-[0.3em] font-black">{currentBranch} Sector</p>
              </div>
            ) : (
              <select 
                value={currentBranch}
                onChange={(e) => handleBranchChange(e.target.value as BranchType)}
                className="bg-black/50 border border-white/20 text-[8px] text-gold uppercase tracking-[0.2em] font-black focus:outline-none cursor-pointer hover:bg-gold/10 transition-colors px-2 py-1.5 rounded-xl appearance-none"
              >
                {BRANCHES.map(b => <option key={b.id} value={b.id} className="bg-surface">{b.name}</option>)}
              </select>
            )}
          </div>
        </div>

        <nav className="flex-1 space-y-3">
          {menuItems.filter(item => !item.roles || item.roles.includes(user.role)).map(item => (
            <button 
              key={item.id}
              onClick={() => {
                if (item.action) item.action();
                else setActiveTab(item.id as any);
              }}
              className={cn(
                "w-full flex items-center gap-4 px-6 py-5 rounded-2xl font-black transition-all text-[11px] uppercase tracking-[0.3em] group",
                activeTab === item.id 
                  ? "bg-hologram/10 text-hologram border border-hologram/30 shadow-[0_10px_20px_rgba(0,240,255,0.1)] translate-x-1" 
                  : "text-text-secondary hover:text-white hover:bg-white/2 hover:translate-x-1"
              )}
            >
              <item.icon className={cn("w-5 h-5 transition-transform group-hover:scale-125", activeTab === item.id ? "text-hologram" : "text-text-muted")} />
              {item.label}
              {activeTab === item.id && (
                <motion.div 
                    layoutId="nav-glow" 
                    className="absolute inset-0 bg-hologram/5 blur-md rounded-2xl pointer-events-none" 
                />
              )}
            </button>
          ))}
        </nav>

        <div className="pt-8 border-t border-white/5 space-y-8">
          <div className="flex items-center gap-4 px-5 py-5 bg-black/40 rounded-3xl border border-white/10 shadow-inner group cursor-pointer hover:border-gold/30 transition-all">
            <div className="w-12 h-12 rounded-2xl bg-gold/10 flex items-center justify-center border border-gold/20 inner-glow group-hover:shadow-[0_0_15px_rgba(255,184,0,0.3)] transition-all">
              <UserCircle className="w-6 h-6 text-gold" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-black text-[11px] truncate text-white uppercase tracking-tight" title={user.name}>{user.name}</p>
              <p className="text-[8px] text-text-muted uppercase font-black tracking-widest group-hover:text-gold/60 transition-colors">Credential: {user.role}</p>
            </div>
          </div>
          <Button variant="outline" className="w-full text-[10px] h-16 border-white/10 text-zinc-500 hover:border-red-500/40 hover:text-red-400 group rounded-3xl" onClick={() => { logout(); navigate('/'); }}>
            <LogOut className="w-4 h-4 group-hover:rotate-180 transition-transform duration-500" /> Logout
          </Button>
        </div>
      </aside>

      <main className="flex-1 h-screen overflow-y-auto relative custom-scrollbar">
        <div className="absolute top-0 right-0 w-[50%] h-[30%] bg-blue-600/5 blur-[120px] pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[40%] h-[40%] bg-gold/5 blur-[120px] pointer-events-none" />
        
        <div className="p-6 md:p-12 max-w-7xl mx-auto relative z-10 pb-32">
          <header className="mb-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-2">
              <p className="text-[10px] text-gold font-black uppercase tracking-[0.4em] mb-1">
                {activeTab.replace('_', ' ')} // STATUS: ACTIVE
              </p>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-display font-black text-white uppercase tracking-tighter">
                {activeTab === 'DASHBOARD' ? "Welcome back, " : ""}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-white to-text-secondary">
                  {activeTab === 'DASHBOARD' ? user.name.split(' ')[0] : activeTab.split('_').join(' ')}
                </span>
              </h1>
            </div>
            
            <div className="flex items-center gap-4 bg-white/5 rounded-2xl p-2 border border-white/5">
              <div className="flex items-center gap-2 px-4 py-2 border-r border-white/10">
                <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)] animate-pulse" />
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">Mainnet Link</span>
              </div>
              <div className="px-4 py-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-text-secondary">100% Up</span>
              </div>
            </div>
          </header>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.4 }}
            >
              {user.role === 'STUDENT' ? (
                activeTab === 'CERTIFICATES' ? (
                  <div className="flex flex-col items-center justify-center h-[50vh] space-y-10">
                    <div className="relative">
                      <div className="absolute inset-0 bg-gold/20 blur-3xl rounded-full" />
                      <div className="w-32 h-32 bg-gold/10 rounded-full flex items-center justify-center border border-gold/20 relative z-10 inner-glow gold-glow animate-pulse">
                        <Award className="w-16 h-16 text-gold" />
                      </div>
                    </div>
                    <div className="text-center space-y-4">
                      <h3 className="text-xl sm:text-2xl font-display font-black text-white uppercase tracking-tight">Your Academic Credentials</h3>
                      <p className="text-text-secondary font-medium max-w-sm mx-auto uppercase text-[10px] tracking-[0.2em]">Verify, display and export your institutional achievement archive.</p>
                      <Button variant="gold" className="px-12 h-16 shadow-gold-glow" onClick={() => setStudentCert(user as any)}>
                        <Award className="w-5 h-5" /> Generate Vault Certificate
                      </Button>
                    </div>
                  </div>
                ) : (
                  <StudentView student={user as any} examConfigs={examConfigs} />
                )
              ) : (
                <>
                  {activeTab === 'DASHBOARD' && <WelcomeDashboard students={branchStudents} branch={currentBranch} />}
                  {activeTab === 'STUDENTS' && <ManagementView user={user} students={branchStudents} branch={currentBranch} examConfigs={examConfigs} />}
                  {activeTab === 'ATTENDANCE' && <AttendanceView user={user} students={branchStudents} branch={currentBranch} />}
                  {activeTab === 'CERTIFICATES' && <CertificatesStaffView students={branchStudents} branch={currentBranch} examConfigs={examConfigs} />}
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      <nav className="md:hidden fixed bottom-6 left-6 right-6 z-50 bg-surface-variant/80 backdrop-blur-2xl border border-white/10 p-2 flex justify-around items-center rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.8)]">
        {menuItems.filter(item => !item.roles || item.roles.includes(user.role)).map(item => (
          <button 
            key={item.id}
            onClick={() => {
              if (item.action) item.action();
              else setActiveTab(item.id as any);
            }}
            className={cn(
              "flex flex-col items-center gap-1 p-3 rounded-2xl transition-all duration-300 relative",
              activeTab === item.id ? "text-gold" : "text-text-muted"
            )}
          >
            {activeTab === item.id && <motion.div layoutId="mobile-nav-bg" className="absolute inset-0 bg-gold/10 rounded-2xl" />}
            <item.icon className="w-5 h-5 relative z-10" />
            <span className="text-[7px] font-black uppercase tracking-widest relative z-10">{item.label.split(' ')[0]}</span>
          </button>
        ))}
      </nav>

      <AnimatePresence>
        {showProfileEdit && <ProfileEditModal onClose={() => setShowProfileEdit(false)} />}
        {showExamConfig && <ExamConfigModal configs={examConfigs} onClose={() => setShowExamConfig(false)} />}
        {showCertConfig && <CertificateConfigModal onClose={() => setShowCertConfig(false)} />}
        {studentCert && <CertificateModal student={studentCert} examConfigs={examConfigs} onClose={() => setStudentCert(null)} />}
      </AnimatePresence>
    </div>
  );
};

const StudentView = React.memo(({ student, examConfigs }: { student: Student, examConfigs: Record<string, number> }) => {
  const [activeSubTab, setActiveSubTab] = useState<'HOME' | 'ATTENDANCE' | 'MARKS' | 'PROFILE'>('HOME');
  const [selectedWeekDate, setSelectedWeekDate] = useState('2026-10-17');
  
  // Marks tab states
  const [selectedExam, setSelectedExam] = useState('FA1');
  const [showCert, setShowCert] = useState(false);

  const examMarks = useMemo(() => student.marks?.[selectedExam] || {}, [student.marks, selectedExam]);
  const subjects = useMemo(() => BRANCH_SUBJECTS[student.branch] || [], [student.branch]);
  const totalMarks = useMemo(() => (Object.values(examMarks) as number[]).reduce((a: number, b: number) => a + b, 0), [examMarks]);
  const maxMarksPerSubject = examConfigs[selectedExam] || 100;
  const totalPossible = subjects.length * maxMarksPerSubject;
  const percentage = totalPossible > 0 ? (totalMarks / totalPossible) * 100 : 0;

  // Week days list matching the exact screenshot (Oct 16 to 22)
  const weekDays = useMemo(() => {
    return [
      { dateStr: 'Oct 16', dayName: 'Oct', dayNum: '16', fullDate: '2026-10-16' },
      { dateStr: 'Mo 17', dayName: 'Mo', dayNum: '17', fullDate: '2026-10-17' },
      { dateStr: 'Tu 18', dayName: 'Tu', dayNum: '18', fullDate: '2026-10-18' },
      { dateStr: 'We 19', dayName: 'We', dayNum: '19', fullDate: '2026-10-19' },
      { dateStr: 'Th 20', dayName: 'Th', dayNum: '20', fullDate: '2026-10-20' },
      { dateStr: 'Fr 21', dayName: 'Fr', dayNum: '21', fullDate: '2026-10-21' },
      { dateStr: 'Sa 22', dayName: 'Sa', dayNum: '22', fullDate: '2026-10-22' },
    ];
  }, []);

  // Static high-fidelity historical logs matching the screenshot
  const historicalLogs = useMemo(() => {
    return [
      { dateStr: 'Oct 21', status: 'PRESENT', label: 'Present' },
      { dateStr: 'Oct 19', status: 'ABSENT', label: 'Absent' },
      { dateStr: 'Oct 18', status: 'PRESENT', label: 'Present' },
      { dateStr: 'Oct 17', status: 'PRESENT', label: 'Present' },
      { dateStr: 'Oct 16', status: 'LATE', label: 'Late' },
      { dateStr: 'Oct 14', status: 'PRESENT', label: 'Present' },
      { dateStr: 'Oct 13', status: 'PRESENT', label: 'Present' },
      { dateStr: 'Oct 12', status: 'ABSENT', label: 'Absent' },
    ];
  }, []);

  // Trend data
  const trendData = useMemo(() => {
    const data = EXAMS.map(exam => {
      const marks = student.marks?.[exam] || {};
      const subjectsForCalc = subjects.length > 0 ? subjects : (BRANCH_SUBJECTS[student.branch] || []);
      const total = Object.values(marks).reduce((a: any, b: any) => a + (typeof b === 'number' ? b : 0), 0);
      const possible = (subjectsForCalc.length || 1) * (examConfigs[exam] || 100);
      const hasMarks = Object.keys(marks).length > 0;
      return {
        name: exam,
        percentage: possible > 0 ? parseFloat(((total / possible) * 100).toFixed(1)) : 0,
        total: total,
        hasMarks
      };
    });
    const filtered = data.filter(d => d.hasMarks);
    return filtered.length > 0 ? filtered : data;
  }, [student.marks, subjects, examConfigs, student.branch]);

  const hasTrendData = useMemo(() => {
    return student.marks && Object.keys(student.marks).length > 0 && trendData.some(d => d.total > 0);
  }, [student.marks, trendData]);

  const subTabs = [
    { id: 'HOME', label: 'Home' },
    { id: 'ATTENDANCE', label: 'Attendance' },
    { id: 'MARKS', label: 'Marks' },
    { id: 'PROFILE', label: 'Profile' },
  ] as const;

  return (
    <div className="space-y-8">
      {/* Dynamic Tab Bar matching top-level image navigation */}
      <div className="flex border-b border-white/5 overflow-x-auto gap-2 sm:gap-6 custom-scrollbar scrollbar-none">
        {subTabs.map((tab) => {
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id)}
              className={cn(
                "px-4 sm:px-6 py-4 text-[11px] font-black uppercase tracking-widest transition-all border-b-2 relative whitespace-nowrap",
                isActive ? "text-emerald-400 border-emerald-500 font-extrabold" : "text-white/50 border-transparent hover:text-white"
              )}
            >
              {tab.label}
              {isActive && (
                <motion.div 
                  layoutId="subtab-indicator" 
                  className="absolute bottom-0 left-0 right-0 h-[2px] bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.7)]" 
                />
              )}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeSubTab}
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -15 }}
          transition={{ duration: 0.3 }}
        >
          {activeSubTab === 'HOME' && (
            <div className="space-y-10">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 bg-gradient-to-r from-blue-950/20 to-gold-950/10 border border-white/5 p-8 rounded-[2rem] shadow-inner relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-r from-blue-500/5 via-transparent to-transparent pointer-events-none" />
                <div>
                  <p className="text-[10px] text-gold font-black uppercase tracking-[0.3em] mb-1 italic">// Registered Session Profile</p>
                  <h2 className="text-3xl font-display font-black text-white uppercase italic tracking-tighter" title={student.name}>
                    Welcome Back, {student.name.split(' ')[0]}
                  </h2>
                  <p className="text-xs text-text-secondary font-medium mt-1">Review your latest academic milestones, attendance history, and achievement vaults.</p>
                </div>
                <Button variant="gold" className="px-8 h-14 rounded-2xl shadow-gold-glow shrink-0 mt-2 sm:mt-0" onClick={() => setShowCert(true)}>
                  <Award className="w-5 h-5" /> Download Certificate
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <GlassCard className="p-6 md:p-8 border-white/5 hover:border-blue-500/30 group">
                  <p className="text-white/40 text-[9px] uppercase font-black tracking-wider mb-4 group-hover:text-blue-400 transition-colors">Class Details</p>
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-2xl sm:text-3xl font-display font-black text-white uppercase italic">{student.class}</h3>
                    <span className="text-blue-500 font-display font-black text-xl italic tracking-tighter">S-{student.section}</span>
                  </div>
                </GlassCard>
                
                <GlassCard className="p-6 md:p-8 border-white/5 hover:border-gold/30 group">
                  <p className="text-white/40 text-[9px] uppercase font-black tracking-wider mb-4 group-hover:text-gold transition-colors">Percentage</p>
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-3xl sm:text-4xl font-display font-black text-gold italic drop-shadow-[0_10px_15px_rgba(255,184,0,0.3)]">
                      {percentage.toFixed(1)}%
                    </h3>
                    <span className="text-gold/40 text-[10px] font-black uppercase">Overall</span>
                  </div>
                </GlassCard>

                <GlassCard className="p-6 md:p-8 border-white/5 hover:border-emerald-500/30 group">
                  <p className="text-white/40 text-[9px] uppercase font-black tracking-wider mb-4 group-hover:text-emerald-400 transition-colors">Pass/Fail Status</p>
                  <div className="flex items-center gap-3">
                    <div className={cn("w-3 h-3 rounded-full animate-pulse", percentage >= 35 ? "bg-emerald-500" : "bg-red-500")} />
                    <h3 className={cn("text-xl sm:text-2xl font-display font-black uppercase italic", percentage >= 35 ? "text-emerald-500" : "text-red-500")}>
                        {percentage >= 35 ? 'Passed' : 'Failed'}
                    </h3>
                  </div>
                </GlassCard>
              </div>

              <div className="p-8 bg-gold/10 border border-gold/20 rounded-[2.5rem] flex items-center justify-center gap-4 shadow-inner max-w-xl mx-auto text-center group">
                <Trophy className="w-8 h-8 text-gold animate-bounce" />
                <div>
                  <h4 className="text-sm font-display font-black text-white uppercase tracking-wider">Honorary Merit Standing</h4>
                  <p className="text-[10px] text-zinc-400 uppercase tracking-widest mt-1">Current Evaluation Tier: <span className="text-gold font-black font-mono">{percentage >= 80 ? 'DISTINCTION (A+ GRADE)' : percentage >= 35 ? 'STANDARD RECORD (PASS)' : 'UNSATISFACTORY PROGRESS'}</span></p>
                </div>
              </div>
            </div>
          )}

          {activeSubTab === 'ATTENDANCE' && (
            <div className="max-w-2xl mx-auto">
              <GlassCard className="p-6 md:p-10 border-white/10 shadow-2xl relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 via-transparent to-transparent pointer-events-none" />
                
                {/* Visual Attendance header matching the screenshot */}
                <div className="flex items-center justify-between pb-6 border-b border-white/5 mb-6">
                  <div>
                    <h2 className="text-2xl font-display font-black text-white tracking-widest uppercase italic">
                      ATTENDANCE
                    </h2>
                    <p className="text-[11px] text-zinc-400 font-bold tracking-wider uppercase mt-1">
                      Fall Semester 2026 | {student.class} - S-{student.section}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 bg-black/60 rounded-xl p-2 border border-white/10 shrink-0">
                    <div className="p-1.5 text-emerald-500 cursor-pointer hover:text-emerald-400 transition-colors">
                      <Calendar className="w-5 h-5" />
                    </div>
                    <div className="w-px h-5 bg-white/10" />
                    <div className="p-1.5 text-emerald-500 cursor-pointer hover:text-emerald-400 transition-colors">
                      <BarChart3 className="w-5 h-5" />
                    </div>
                  </div>
                </div>

                {/* Week Day Indicator bar matching screenshot */}
                <div className="grid grid-cols-7 gap-1.5 sm:gap-3 bg-black/40 p-3 rounded-2xl border border-white/5 mb-8">
                  {weekDays.map((day) => {
                    const isSelected = selectedWeekDate === day.fullDate;
                    return (
                      <button
                        key={day.fullDate}
                        onClick={() => setSelectedWeekDate(day.fullDate)}
                        className={cn(
                          "flex flex-col items-center justify-center py-4 rounded-xl transition-all border outline-none",
                          isSelected 
                            ? "bg-emerald-950/80 border-emerald-500 text-white shadow-[0_0_15px_rgba(16,185,129,0.3)] scale-[1.04]" 
                            : "bg-transparent border-transparent text-zinc-500 hover:text-white"
                        )}
                      >
                        <span className="text-[9px] font-black uppercase tracking-wider block opacity-70">{day.dayName}</span>
                        <span className={cn("text-sm font-black tracking-tight mt-1 ml-0.5", isSelected ? "text-emerald-400 font-bold" : "text-white/90")}>{day.dayNum}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Statistics Box Layout matching screenshot */}
                <div className="grid grid-cols-4 gap-2 bg-black/40 p-5 rounded-2xl border border-white/5 mb-8 text-center shrink-0">
                  <div className="space-y-1">
                    <p className="text-[9px] uppercase font-black text-zinc-400 tracking-wider">Total</p>
                    <p className="text-xl sm:text-2xl font-display font-black text-emerald-400">88%</p>
                  </div>
                  <div className="space-y-1 border-l border-white/5">
                    <p className="text-[9px] uppercase font-black text-zinc-400 tracking-wider">Present</p>
                    <p className="text-xl sm:text-2xl font-display font-black text-emerald-400">31</p>
                  </div>
                  <div className="space-y-1 border-l border-white/5">
                    <p className="text-[9px] uppercase font-black text-zinc-400 tracking-wider">Absent</p>
                    <p className="text-xl sm:text-2xl font-display font-black text-red-500">4</p>
                  </div>
                  <div className="space-y-1 border-l border-white/5">
                    <p className="text-[9px] uppercase font-black text-zinc-400 tracking-wider">Late</p>
                    <p className="text-xl sm:text-2xl font-display font-black text-amber-500 font-black">2</p>
                  </div>
                </div>

                {/* Log results list block */}
                <div className="space-y-3">
                  <h3 className="text-xs font-black uppercase text-white/40 tracking-wider mb-4 flex items-center gap-2">
                    <Activity className="w-4 h-4 text-emerald-500 animate-pulse" /> Recent Attendance Record History
                  </h3>
                  
                  <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                    {historicalLogs.map((log) => {
                      const isPresent = log.status === 'PRESENT';
                      const isAbsent = log.status === 'ABSENT';
                      const isLate = log.status === 'LATE';

                      const textLabel = isPresent ? 'Present' : isAbsent ? 'Absent' : 'Late';
                      const statusColor = isPresent 
                        ? 'text-emerald-400' 
                        : isAbsent 
                          ? 'text-red-400' 
                          : 'text-amber-400';

                      return (
                        <div 
                          key={log.dateStr} 
                          className="flex items-center justify-between p-4 bg-white/[0.02] border border-white/5 rounded-xl hover:bg-white/[0.04] transition-all"
                        >
                          <div className="flex items-center gap-8">
                            <span className="text-[11px] font-mono font-bold text-zinc-400">{log.dateStr}</span>
                            <span className="text-[11px] font-black uppercase text-white/80">{textLabel}</span>
                          </div>
                          
                          <span className={cn("text-[11px] font-black uppercase font-display italic tracking-widest", statusColor)}>
                            {textLabel}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </GlassCard>
            </div>
          )}

          {activeSubTab === 'MARKS' && (
            <div className="space-y-12">
              <div className="flex justify-between items-center bg-black/40 border border-white/10 p-5 rounded-2xl max-w-md">
                <label className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider shrink-0">Selected Examination</label>
                <select 
                  value={selectedExam} 
                  onChange={(e) => setSelectedExam(e.target.value)}
                  className="bg-black/60 border border-gold/20 rounded-xl px-4 py-2 text-[10px] font-black uppercase tracking-wider focus:outline-none text-gold cursor-pointer"
                >
                  {EXAMS.map(e => <option key={e} value={e} className="bg-surface">{e} Exam</option>)}
                </select>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                <GlassCard className="p-6 md:p-10 lg:col-span-2 h-[500px] flex flex-col border-white/5">
                  <div className="flex items-center justify-between mb-10">
                     <div className="space-y-1">
                       <h3 className="text-xl font-display font-black text-white uppercase italic tracking-tighter flex items-center gap-3">
                         <Activity className="w-5 h-5 text-blue-500 animate-pulse" /> Performance Progress
                       </h3>
                       <p className="text-[9px] text-white/30 uppercase tracking-wider font-black italic">Your marks trend across all exams</p>
                     </div>
                  </div>
                  <div className="w-full h-[340px] relative">
                    {!hasTrendData && (
                        <div className="absolute inset-0 flex items-center justify-center">
                            <div className="text-center space-y-4">
                                <div className="w-16 h-16 bg-white/5 rounded-full mx-auto flex items-center justify-center animate-pulse">
                                    <Eye className="w-8 h-8 text-white/20" />
                                </div>
                                <p className="text-[10px] text-white/20 uppercase font-black tracking-[0.4em]">No performance record</p>
                            </div>
                        </div>
                    )}
                    <ResponsiveContainer width="99%" height="100%">
                      <AreaChart data={trendData}>
                        <defs>
                          <linearGradient id="colorPerc" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#FFB800" stopOpacity={0.6}/>
                            <stop offset="95%" stopColor="#FFB800" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                        <XAxis 
                          dataKey="name" 
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: 'rgba(255,255,255,0.6)', fontSize: 10, fontWeight: 900 }}
                        />
                        <YAxis 
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: 'rgba(255,255,255,0.6)', fontSize: 10, fontWeight: 900 }}
                          domain={[0, 100]}
                        />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#050505', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '1rem', boxShadow: '0 10px 30px rgba(0,0,0,0.8)' }}
                          itemStyle={{ color: '#FFB800', fontWeight: 900, fontSize: '12px' }}
                          cursor={{ stroke: 'rgba(255,255,255,0.1)', strokeWidth: 2 }}
                        />
                        <Area type="monotone" dataKey="percentage" stroke="#FFB800" strokeWidth={3} fillOpacity={1} fill="url(#colorPerc)" animationDuration={1500} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </GlassCard>

                <GlassCard className="p-8 border-white/5 flex flex-col justify-between overflow-y-auto custom-scrollbar">
                    <div className="space-y-6">
                        <div className="pb-4 border-b border-white/5">
                            <p className="text-[9px] text-gold font-black uppercase tracking-[0.4em] mb-1 italic">Exam Performance</p>
                            <h4 className="text-xl font-display font-black text-white uppercase italic tracking-tighter w-full truncate" title="Subject Marks">Subject Marks</h4>
                        </div>
                        
                        <div className="space-y-4">
                            {subjects.map((sub, i) => {
                                const mark = examMarks[sub] || 0;
                                const perc = (mark / maxMarksPerSubject) * 100;
                                return (
                                    <motion.div 
                                        initial={{ x: -20, opacity: 0 }}
                                        animate={{ x: 0, opacity: 1 }}
                                        transition={{ delay: i * 0.05 }}
                                        key={sub} 
                                        className="group flex flex-col gap-2 p-5 bg-white/[0.02] hover:bg-white/[0.05] border border-white/5 rounded-3xl transition-all"
                                    >
                                        <div className="flex items-center justify-between min-w-0 w-full gap-4">
                                            <span className="text-[10px] font-black uppercase tracking-widest text-white/60 group-hover:text-white transition-colors truncate block flex-1" title={sub}>{sub}</span>
                                            <span className={cn("text-xs font-mono font-bold shrink-0", perc < 35 ? "text-red-500" : "text-gold")}>{mark}/{maxMarksPerSubject}</span>
                                        </div>
                                        <div className="h-1.5 w-full bg-black/40 rounded-full overflow-hidden shadow-inner font-black">
                                            <motion.div 
                                                initial={{ width: 0 }}
                                                animate={{ width: `${perc}%` }}
                                                className={cn("h-full rounded-full transition-all duration-1000", perc < 35 ? "bg-red-500" : "bg-gradient-to-r from-gold to-transparent")} 
                                            />
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </div>
                    </div>

                    <div className="mt-8 p-6 bg-gold/10 border border-gold/20 rounded-[2.5rem] flex items-center justify-center gap-3">
                        <Award className="w-6 h-6 text-gold animate-bounce" />
                        <span className="text-[10px] text-gold font-black uppercase tracking-[0.2em]">Rank: {percentage >= 80 ? 'Distinction' : 'Average'}</span>
                    </div>
                </GlassCard>
              </div>
            </div>
          )}

          {activeSubTab === 'PROFILE' && (
            <div className="max-w-2xl mx-auto space-y-8">
              <GlassCard className="p-8 border-white/5 text-center relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-gold/10 blur-3xl pointer-events-none rounded-full" />
                <div className="w-24 h-24 bg-gradient-to-br from-blue-500/10 to-gold/10 border border-white/10 rounded-[2rem] mx-auto flex items-center justify-center mb-6 font-black">
                  <UserCircle className="w-12 h-12 text-gold" />
                </div>
                <h3 className="text-2xl font-display font-black text-white uppercase italic truncate max-w-full" title={student.name}>{student.name}</h3>
                <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-black mt-1">Roll ID: {student.id.slice(-8).toUpperCase()} | USERNAME: {student.username}</p>
                <div className="w-32 h-1 bg-gold/20 mx-auto mt-4 rounded-full font-black" />

                <div className="grid grid-cols-2 gap-4 mt-10 text-left">
                  <div className="p-5 bg-white/[0.02] border border-white/5 rounded-2xl font-black">
                    <span className="block text-[9px] uppercase font-black text-zinc-500 tracking-wider">Branch Enrolled</span>
                    <span className="text-white text-xs font-black uppercase inline-block mt-1">{student.branch} Branch</span>
                  </div>
                  <div className="p-5 bg-white/[0.02] border border-white/5 rounded-2xl">
                    <span className="block text-[9px] uppercase font-black text-zinc-500 tracking-wider">Class Grade Sec</span>
                    <span className="text-white text-xs font-black uppercase inline-block mt-1">Grade {student.class} (S-{student.section})</span>
                  </div>
                  <div className="p-5 bg-white/[0.02] border border-white/5 rounded-2xl col-span-2">
                    <span className="block text-[9px] uppercase font-black text-zinc-500 tracking-wider font-display">Unique Registration UID Key</span>
                    <code className="text-gold text-[10px] font-mono font-bold select-all inline-block mt-2">{student.id}</code>
                  </div>
                </div>
              </GlassCard>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <AnimatePresence>
        {showCert && <CertificateModal student={student} examConfigs={examConfigs} onClose={() => setShowCert(false)} />}
      </AnimatePresence>
    </div>
  );
});

const ManagementView = React.memo(({ user, students, branch, examConfigs }: { user: User, students: Student[], branch: BranchType, examConfigs: Record<string, number> }) => {
  const { refreshData } = useAuth();
  const fullBranchInfo = useMemo(() => BRANCHES.find(b => b.id === branch), [branch]);
  const grades = useMemo(() => fullBranchInfo?.grades || ['10th'], [fullBranchInfo]);
  
  const [selectedClass, setSelectedClass] = useState(grades[grades.length - 1]);
  const [selectedSection, setSelectedSection] = useState('A');
  const [selectedExam, setSelectedExam] = useState('FA1');
  const [searchTerm, setSearchTerm] = useState('');
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editingCredentials, setEditingCredentials] = useState<Student | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState<string | null>(null);

  useEffect(() => {
    if (!grades.includes(selectedClass)) {
      setSelectedClass(grades[grades.length - 1]);
    }
  }, [branch, grades, selectedClass]);

  const filteredStudents = useMemo(() => 
    students.filter(s => {
      const matchesFilters = s.branch === branch && s.class === selectedClass && s.section === selectedSection;
      if (!matchesFilters) return false;
      if (!searchTerm) return true;
      const term = searchTerm.toLowerCase();
      return s.name.toLowerCase().includes(term) || s.username.toLowerCase().includes(term);
    }),
    [students, branch, selectedClass, selectedSection, searchTerm]
  );
  const maxMarks = examConfigs[selectedExam] || 100;

  const handleDelete = useCallback(async () => {
    if (!studentToDelete) return;
    try {
      const res = await fetchApi(`/api/students/${studentToDelete}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setStudentToDelete(null);
        refreshData();
      }
    } catch (err) {
      console.error(err);
    }
  }, [studentToDelete, refreshData]);

  return (
    <div className="space-y-12">
      <div className="flex flex-wrap gap-6 items-center justify-between">
        <div className="flex flex-wrap gap-4 items-center">
          <div className="relative group">
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-gold/60 group-focus-within:text-gold transition-colors" />
            <input 
              type="text" 
              placeholder="Search students..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-black/60 border border-white/20 rounded-2xl pl-14 pr-6 py-4 text-[12px] font-black uppercase tracking-[0.2em] focus:outline-none focus:border-gold/50 text-white w-80 transition-all shadow-inner"
            />
          </div>
        <div className="flex bg-black/60 rounded-[1.5rem] p-1.5 border border-white/20 shadow-inner">
            <select 
              value={selectedClass} 
              onChange={(e) => setSelectedClass(e.target.value)}
              className="bg-transparent px-5 py-3 text-[11px] font-black uppercase tracking-[0.2em] focus:outline-none text-gold cursor-pointer hover:bg-gold/5 rounded-xl transition-all"
            >
              {grades.map(c => <option key={c} value={c} className="bg-surface">{c} GRADE</option>)}
            </select>
            <div className="w-px h-8 bg-white/10 self-center mx-2" />
            <select 
              value={selectedSection} 
              onChange={(e) => setSelectedSection(e.target.value)}
              className="bg-transparent px-5 py-3 text-[11px] font-black uppercase tracking-[0.2em] focus:outline-none text-gold cursor-pointer hover:bg-gold/5 rounded-xl transition-all"
            >
              {SECTIONS.map(s => <option key={s} value={s} className="bg-surface">SEC-{s}</option>)}
            </select>
          </div>
          <div className="relative bg-black/60 rounded-[1.5rem] border border-white/20 px-5 flex items-center group">
            <Zap className="w-4 h-4 text-gold/60 mr-3 group-hover:text-gold animate-pulse" />
            <select 
              value={selectedExam} 
              onChange={(e) => setSelectedExam(e.target.value)}
              className="bg-transparent py-4 text-[11px] font-black uppercase tracking-[0.2em] focus:outline-none text-gold cursor-pointer pr-4"
            >
              {EXAMS.map(e => <option key={e} value={e} className="bg-surface">{e} EXAM</option>)}
            </select>
          </div>
        </div>
        {(user.role === 'HEAD' || user.role === 'TEACHER') && (
          <Button variant="gold" onClick={() => setShowAddModal(true)} className="h-16 px-10 shadow-gold-glow-lg rounded-2xl">
            <Plus className="w-5 h-5 mr-2" /> Add Student
          </Button>
        )}
      </div>

      <GlassCard className="p-0 border-white/10 shadow-2xl overflow-hidden" hover={false}>
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="bg-white/[0.05] border-b border-white/10">
                <th className="p-8 text-[11px] font-black uppercase tracking-[0.2em] text-white/70">Student Name</th>
                <th className="p-8 text-[11px] font-black uppercase tracking-[0.2em] text-white/70">Credentials</th>
                <th className="p-8 text-[11px] font-black uppercase tracking-[0.2em] text-white/70">{selectedExam} Percentage</th>
                <th className="p-8 text-[11px] font-black uppercase tracking-[0.2em] text-white/70 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-20 text-center">
                    <div className="flex flex-col items-center gap-4 opacity-20">
                      <Database className="w-16 h-16 mb-4" />
                      <p className="text-[12px] font-black uppercase tracking-[1em]">No Students Found</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s, i) => {
                  const examMarks = s.marks?.[selectedExam] || {};
                  const subjects = BRANCH_SUBJECTS[s.branch] || [];
                  const totalMarks: number = (Object.values(examMarks) as number[]).reduce((a: number, b: number) => a + b, 0);
                  const totalPossible: number = subjects.length * maxMarks;
                  const percentage: number = totalPossible > 0 ? (totalMarks / totalPossible) * 100 : 0;
                  
                  return (
                    <motion.tr 
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      key={s.id} 
                      className="border-b border-white/5 hover:bg-white/[0.02] transition-colors group"
                    >
                      <td className="p-8">
                        <div className="flex items-center gap-5">
                          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500/10 to-gold/10 border border-white/10 flex items-center justify-center font-display font-black text-white group-hover:border-gold/40 transition-colors shadow-inner">
                            {s.name[0]}
                          </div>
                          <div className="min-w-0">
                            <p className="font-display font-black text-white uppercase tracking-tight group-hover:text-gold transition-colors truncate max-w-[150px] sm:max-w-[240px] block" title={s.name}>{s.name}</p>
                            <p className="text-[10px] text-white/60 font-black uppercase tracking-widest">{s.id.slice(-8)} // UID</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-8">
                        <div className="space-y-3">
                          <div className="flex items-center gap-3">
                            <span className="text-[9px] text-white/20 font-black uppercase w-8">ID</span>
                            <code className="text-white text-[10px] font-mono font-bold bg-black/40 px-3 py-1.5 rounded-lg border border-white/10 shadow-inner">{s.username}</code>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-[9px] text-gold/30 font-black uppercase w-8">Pass</span>
                            <code className="text-gold text-[10px] font-mono font-bold bg-gold/10 px-3 py-1.5 rounded-lg border border-gold/20">{s.passwordPlain}</code>
                          </div>
                        </div>
                      </td>
                      <td className="p-8">
                        <div className="flex items-center gap-4">
                          <div className="flex-1 max-w-[120px] h-1.5 bg-black/40 rounded-full overflow-hidden border border-white/5 relative">
                            <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${percentage}%` }}
                              className={cn("h-full rounded-full transition-all duration-1000", percentage < 35 ? "bg-red-500" : "bg-gradient-to-r from-gold to-transparent")} 
                            />
                          </div>
                          <span className={cn("text-[11px] font-black font-mono", percentage < 35 ? "text-red-400" : "text-white")}>
                            {percentage.toFixed(0)}%
                          </span>
                        </div>
                      </td>
                      <td className="p-8 text-right">
                        <div className="flex items-center justify-end gap-3 translate-x-2 opacity-0 group-hover:opacity-100 group-hover:translate-x-0 transition-all">
                          <button 
                            onClick={() => setEditingStudent(s)}
                            className="p-3.5 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded-xl hover:bg-blue-500 hover:text-white transition-all shadow-lg"
                            title="Update Marks"
                          >
                            <Activity className="w-4 h-4" />
                          </button>
                          {user.role === 'HEAD' && (
                              <button 
                                onClick={() => setEditingCredentials(s)}
                                className="p-3.5 bg-gold/10 text-gold border border-gold/20 rounded-xl hover:bg-gold hover:text-white transition-all shadow-lg"
                                title="Edit Login"
                              >
                                <Lock className="w-4 h-4" />
                              </button>
                          )}
                          <button 
                            onClick={() => setStudentToDelete(s.id)}
                            className="p-3.5 bg-red-500/10 text-red-500 border border-red-500/20 rounded-xl hover:bg-red-500 hover:text-white transition-all shadow-lg"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>

      <AnimatePresence>
        {showAddModal && (
          <AddStudentModal 
            initialBranch={branch}
            onClose={() => setShowAddModal(false)} 
          />
        )}
        {editingStudent && (
          <MarksEditModal 
            student={editingStudent} 
            examConfigs={examConfigs}
            onClose={() => setEditingStudent(null)} 
          />
        )}
        {editingCredentials && (
          <StudentCredentialsModal 
            student={editingCredentials} 
            onClose={() => setEditingCredentials(null)} 
          />
        )}
        {studentToDelete && (
          <Modal title="Delete Student?" onClose={() => setStudentToDelete(null)}>
            <div className="text-center space-y-8 p-6">
              <div className="w-24 h-24 bg-red-500/10 rounded-3xl flex items-center justify-center mx-auto border border-red-500/20 shadow-[0_0_30px_rgba(239,68,68,0.2)] animate-pulse">
                <AlertCircle className="w-12 h-12 text-red-500" />
              </div>
              <div className="space-y-4">
                <h4 className="text-lg font-display font-black text-white uppercase italic tracking-tighter">Confirm Delete</h4>
                <p className="text-text-secondary text-[10px] font-black uppercase tracking-[0.2em] leading-relaxed max-w-xs mx-auto">This student will be removed from the system. This cannot be undone.</p>
              </div>
              <div className="flex gap-4">
                <Button variant="outline" className="flex-1 h-14 rounded-2xl" onClick={() => setStudentToDelete(null)}>Cancel</Button>
                <Button variant="danger" className="flex-1 h-14 rounded-2xl shadow-red-glow" onClick={handleDelete}>Delete Student</Button>
              </div>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
});

const CertificatesStaffView = React.memo(({ students, branch, examConfigs }: { students: Student[], branch: BranchType, examConfigs: Record<string, number> }) => {
  const branchInfo = useMemo(() => BRANCHES.find(b => b.id === branch), [branch]);
  const grades = useMemo(() => branchInfo?.grades || ['10th'], [branchInfo]);
  const [selectedClass, setSelectedClass] = useState(grades[grades.length - 1]);
  const [selectedSection, setSelectedSection] = useState('A');
  const [selectedExam, setSelectedExam] = useState('FA1');
  const [viewingCert, setViewingCert] = useState<Student | null>(null);

  useEffect(() => {
    if (!grades.includes(selectedClass)) {
      setSelectedClass(grades[grades.length - 1]);
    }
  }, [branch, grades, selectedClass]);

  const filteredStudents = useMemo(() => 
    students.filter(s => s.branch === branch && s.class === selectedClass && s.section === selectedSection),
    [students, branch, selectedClass, selectedSection]
  );

  return (
    <div className="space-y-12">
      <div className="flex flex-wrap gap-6">
        <div className="flex bg-black/60 rounded-[1.5rem] p-1.5 border border-white/10 shadow-lg">
          <select 
            value={selectedClass} 
            onChange={(e) => setSelectedClass(e.target.value)}
            className="bg-transparent px-6 py-3 text-[9px] font-black uppercase tracking-[0.2em] focus:outline-none text-gold cursor-pointer hover:bg-gold/5 rounded-xl transition-all"
          >
            {grades.map(c => <option key={c} value={c} className="bg-surface">{c} GRADE</option>)}
          </select>
          <div className="w-px h-8 bg-white/5 self-center mx-2" />
          <select 
            value={selectedSection} 
            onChange={(e) => setSelectedSection(e.target.value)}
            className="bg-transparent px-6 py-3 text-[9px] font-black uppercase tracking-[0.2em] focus:outline-none text-gold cursor-pointer hover:bg-gold/5 rounded-xl transition-all"
          >
            {SECTIONS.map(s => <option key={s} value={s} className="bg-surface">SEC-{s}</option>)}
          </select>
        </div>
        
        <div className="relative bg-black/60 rounded-[1.5rem] border border-white/10 px-6 flex items-center group shadow-lg">
          <BookOpen className="w-4 h-4 text-gold/40 mr-3 group-hover:text-gold transition-colors" />
          <select 
            value={selectedExam} 
            onChange={(e) => setSelectedExam(e.target.value)}
            className="bg-transparent py-4 text-[11px] font-black uppercase tracking-[0.2em] focus:outline-none text-gold cursor-pointer pr-4"
          >
            {EXAMS.map(e => <option key={e} value={e} className="bg-surface">{e} EXAM</option>)}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        <AnimatePresence mode="popLayout">
            {filteredStudents.map((s, i) => (
                <motion.div
                    layout
                    initial={{ opacity: 0, scale: 0.9, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, y: 20 }}
                    transition={{ delay: i * 0.05 }}
                    key={s.id}
                >
                    <GlassCard className="p-8 h-full flex flex-col items-center text-center group border-white/5 hover:border-gold/30 hover:bg-white/[0.03]">
                        <div className="relative mb-8">
                            <div className="absolute inset-0 bg-gold/20 blur-2xl rounded-full scale-0 group-hover:scale-100 transition-transform duration-500" />
                            <div className="w-24 h-24 rounded-[2rem] bg-gradient-to-br from-blue-500/10 to-gold/10 border border-white/10 flex items-center justify-center group-hover:border-gold/40 transition-all shadow-inner relative z-10">
                                <Award className="w-10 h-10 text-gold group-hover:scale-110 transition-transform" />
                            </div>
                        </div>
                        
                        <div className="space-y-1 mb-8 w-full min-w-0">
                            <h3 className="font-display font-black text-xl text-white uppercase italic tracking-tighter group-hover:text-gold transition-colors truncate block w-full" title={s.name}>{s.name}</h3>
                            <p className="text-[10px] text-white/60 font-black uppercase tracking-[0.2em]">{s.id.slice(-8)} // ID</p>
                        </div>

                        <div className="mt-auto w-full pt-6 border-t border-white/5">
                            <Button 
                                variant="gold" 
                                className="w-full h-14 rounded-2xl shadow-gold-glow-none group-hover:shadow-gold-glow transition-all" 
                                onClick={() => { setViewingCert(s); confetti(); }}
                            >
                                <Eye className="w-4 h-4 mr-2" /> View Certificate
                            </Button>
                        </div>
                    </GlassCard>
                </motion.div>
            ))}
        </AnimatePresence>
        
        {filteredStudents.length === 0 && (
          <div className="col-span-full py-24 text-center">
            <div className="flex flex-col items-center gap-6 opacity-20">
                <Box className="w-20 h-20" />
                <p className="text-[12px] font-black uppercase tracking-[0.8em]">No Records Found</p>
            </div>
          </div>
        )}
      </div>

      <AnimatePresence>
        {viewingCert && <CertificateModal student={viewingCert} examId={selectedExam} examConfigs={examConfigs} onClose={() => setViewingCert(null)} />}
      </AnimatePresence>
    </div>
  );
});

// --- Modals ---

const Modal = ({ children, onClose, title }: { children: React.ReactNode; onClose: () => void; title: string }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6">
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="absolute inset-0 bg-black/80 backdrop-blur-md"
    />
    <motion.div 
      initial={{ opacity: 0, scale: 0.95, y: 40 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: 40 }}
      className="w-full max-w-lg bg-surface border border-white/10 rounded-[3rem] shadow-[0_40px_100px_rgba(0,0,0,0.8)] relative z-10 inner-glow"
    >
      <div className="p-8 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
        <div>
            <h3 className="text-xl font-display font-black text-white uppercase tracking-tight">{title}</h3>
            <p className="text-[10px] text-white/50 font-black uppercase tracking-[0.2em] mt-1">S.V.S.N Management System</p>
        </div>
        <button onClick={onClose} className="w-12 h-12 flex items-center justify-center bg-white/5 hover:bg-white/10 rounded-2xl transition-all border border-white/10 text-white/60 hover:text-white">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="p-8 max-h-[75vh] overflow-y-auto custom-scrollbar">
        {children}
      </div>
    </motion.div>
  </div>
);

const AddStudentModal = ({ initialBranch, onClose }: { initialBranch: BranchType, onClose: () => void }) => {
  const { refreshData } = useAuth();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [className, setClassName] = useState('10th');
  const [section, setSection] = useState('A');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
  const [branch, setBranch] = useState<BranchType>(initialBranch);

  const branchInfo = BRANCHES.find(b => b.id === branch);
  const grades = branchInfo?.grades || ['10th'];

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetchApi('/api/students', {
        method: 'POST',
        body: JSON.stringify({ name, username, password, branch, class: className, section })
      });
      if (res.ok) {
        refreshData();
        onClose();
      } else {
        const data = await res.json();
        setError(data.message || 'Failed to add student');
      }
    } catch (err) {
      setError('Connection error');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title="Add New Student" onClose={onClose}>
      <form onSubmit={handleAdd} className="space-y-4">
        <Input label="Full Name" placeholder="John Doe" value={name} onChange={(e: any) => setName(e.target.value)} required />
        <Input label="Username" placeholder="STUDENT001" value={username} onChange={(e: any) => setUsername(e.target.value)} required />
        <Input label="Password" type="password" placeholder="••••••••" value={password} onChange={(e: any) => setPassword(e.target.value)} required />
        
        {error && (
          <div className="bg-red-500/10 border border-red-500/20 p-3 rounded-xl flex items-center text-red-400 text-sm">
            <AlertCircle className="w-4 h-4 mr-2" /> {error}
          </div>
        )}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-white/70 ml-1">Branch</label>
            <select 
              value={branch} 
              onChange={(e) => setBranch(e.target.value as BranchType)}
              disabled={storedUser.role === 'TEACHER'}
              className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50 disabled:opacity-50"
            >
              {BRANCHES.map(b => <option key={b.id} value={b.id} className="bg-[#111]">{b.name}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-white/70 ml-1">Class</label>
            <select 
              value={className} 
              onChange={(e) => setClassName(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            >
              {grades.map(c => <option key={c} value={c} className="bg-[#111]">{c}</option>)}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium text-white/70 ml-1">Section</label>
          <select 
            value={section} 
            onChange={(e) => setSection(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
          >
            {SECTIONS.map(s => <option key={s} value={s} className="bg-[#111]">{s}</option>)}
          </select>
        </div>

        <Button type="submit" className="w-full py-4 mt-4" disabled={loading}>
          {loading ? "Creating..." : "Register Student"}
        </Button>
      </form>
    </Modal>
  );
};

const ProfileEditModal = ({ onClose }: { onClose: () => void }) => {
  const { refreshData, students } = useAuth();
  const [oldPassword, setOldPassword] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error', message: string } | null>(null);
  
  // Teacher management state
  const [teachers, setTeachers] = useState<any[]>([]);
  const [selectedTeacher, setSelectedTeacher] = useState<string>('');
  const [teacherUsername, setTeacherUsername] = useState('');
  const [teacherPassword, setTeacherPassword] = useState('');
  const [newTeacherName, setNewTeacherName] = useState('');
  const [newTeacherUsername, setNewTeacherUsername] = useState('');
  const [newTeacherPassword, setNewTeacherPassword] = useState('');
  const [showAddTeacher, setShowAddTeacher] = useState(false);
  const [teacherToDelete, setTeacherToDelete] = useState<string | null>(null);

  // Student management state
  const [selectedStudent, setSelectedStudent] = useState<string>('');
  const [studentUsername, setStudentUsername] = useState('');
  const [studentPassword, setStudentPassword] = useState('');

  useEffect(() => {
    fetchTeachers();
  }, []);

  const fetchTeachers = async () => {
    try {
      const res = await fetchApi('/api/head/teachers');
      if (res.ok) setTeachers(await res.json());
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    try {
      const res = await fetchApi('/api/head/update-profile', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ oldPassword, newUsername, newPassword })
      });
      if (res.ok) {
        setStatus({ type: 'success', message: 'Profile updated successfully!' });
        setTimeout(onClose, 2000);
      } else {
        const data = await res.json();
        setStatus({ type: 'error', message: data.message || 'Update failed' });
      }
    } catch (err) {
      setStatus({ type: 'error', message: 'Connection error' });
    } finally {
      setLoading(false);
    }
  };

  const handleTeacherUpdate = async () => {
    if (!selectedTeacher) return;
    setLoading(true);
    try {
      const res = await fetchApi('/api/head/update-teacher', {
        method: 'POST',
        body: JSON.stringify({ 
          teacherId: selectedTeacher, 
          newUsername: teacherUsername, 
          newPassword: teacherPassword 
        })
      });
      if (res.ok) {
        setStatus({ type: 'success', message: 'Teacher credentials updated!' });
        setTeacherUsername('');
        setTeacherPassword('');
        fetchTeachers();
        refreshData();
      }
    } catch (err) {
      setStatus({ type: 'error', message: 'Update failed' });
    } finally {
      setLoading(false);
    }
  };

  const handleAddTeacher = async () => {
    if (!newTeacherName || !newTeacherUsername || !newTeacherPassword) return;
    setLoading(true);
    try {
      const res = await fetchApi('/api/head/teachers', {
        method: 'POST',
        body: JSON.stringify({ 
          name: newTeacherName, 
          username: newTeacherUsername, 
          password: newTeacherPassword 
        })
      });
      if (res.ok) {
        setStatus({ type: 'success', message: 'Teacher added successfully!' });
        setNewTeacherName('');
        setNewTeacherUsername('');
        setNewTeacherPassword('');
        setShowAddTeacher(false);
        fetchTeachers();
        refreshData();
      } else {
        const data = await res.json();
        setStatus({ type: 'error', message: data.message || 'Failed to add teacher' });
      }
    } catch (err) {
      setStatus({ type: 'error', message: 'Connection error' });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteTeacher = async () => {
    if (!teacherToDelete) return;
    setLoading(true);
    try {
      const res = await fetchApi(`/api/head/teachers/${teacherToDelete}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setStatus({ type: 'success', message: 'Teacher removed successfully!' });
        setTeacherToDelete(null);
        setSelectedTeacher('');
        fetchTeachers();
        refreshData();
      }
    } catch (err) {
      setStatus({ type: 'error', message: 'Delete failed' });
    } finally {
      setLoading(false);
    }
  };

  const handleStudentUpdate = async () => {
    if (!selectedStudent) return;
    setLoading(true);
    try {
      const res = await fetchApi('/api/head/update-student', {
        method: 'POST',
        body: JSON.stringify({ 
          studentId: selectedStudent, 
          newUsername: studentUsername, 
          newPassword: studentPassword 
        })
      });
      if (res.ok) {
        setStatus({ type: 'success', message: 'Student credentials updated!' });
        setStudentUsername('');
        setStudentPassword('');
        refreshData();
      }
    } catch (err) {
      setStatus({ type: 'error', message: 'Update failed' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title="Institution Settings" onClose={onClose}>
      <div className="space-y-8 max-h-[70vh] overflow-y-auto pr-2 custom-scrollbar">
        <section className="space-y-6">
          <h3 className="text-amber-500 font-bold text-xs uppercase tracking-widest flex items-center gap-2">
            <UserCircle className="w-4 h-4" /> Head Credentials
          </h3>
          <form onSubmit={handleUpdate} className="space-y-4">
            <Input 
              label="Current Password" 
              type="password" 
              placeholder="Verify old password" 
              value={oldPassword}
              onChange={(e: any) => setOldPassword(e.target.value)}
              required
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input 
                label="New Username" 
                placeholder="Enter new username" 
                value={newUsername}
                onChange={(e: any) => setNewUsername(e.target.value)}
              />
              <Input 
                label="New Password" 
                type="password" 
                placeholder="Enter new password" 
                value={newPassword}
                onChange={(e: any) => setNewPassword(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              Update Head Profile
            </Button>
          </form>
        </section>

        <div className="h-px bg-white/10" />

        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-amber-500 font-bold text-xs uppercase tracking-widest flex items-center gap-2">
              <Users className="w-4 h-4" /> Teacher Management
            </h3>
            <button 
              onClick={() => setShowAddTeacher(!showAddTeacher)}
              className="text-[10px] bg-amber-500/10 text-amber-500 px-2 py-1 rounded-lg font-bold uppercase hover:bg-amber-500/20 transition-colors"
            >
              {showAddTeacher ? "Cancel" : "Add Teacher"}
            </button>
          </div>

          {showAddTeacher ? (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="space-y-4 p-4 bg-white/5 rounded-2xl border border-white/10"
            >
              <Input label="Teacher Name" placeholder="Full Name" value={newTeacherName} onChange={(e: any) => setNewTeacherName(e.target.value)} />
              <div className="grid grid-cols-2 gap-4">
                <Input label="Username" placeholder="Username" value={newTeacherUsername} onChange={(e: any) => setNewTeacherUsername(e.target.value)} />
                <Input label="Password" type="password" placeholder="Password" value={newTeacherPassword} onChange={(e: any) => setNewTeacherPassword(e.target.value)} />
              </div>
              <Button onClick={handleAddTeacher} className="w-full" disabled={loading}>Register Teacher</Button>
            </motion.div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-white/70 ml-1">Select Teacher</label>
                <div className="flex gap-2">
                  <select 
                    value={selectedTeacher}
                    onChange={(e) => setSelectedTeacher(e.target.value)}
                    className="flex-1 bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                  >
                    <option value="" className="bg-[#111]">Choose a teacher...</option>
                    {teachers.map(t => <option key={t.id} value={t.id} className="bg-[#111]">{t.name} ({t.username})</option>)}
                  </select>
                  {selectedTeacher && (
                    <button 
                      onClick={() => setTeacherToDelete(selectedTeacher)}
                      className="p-3 bg-red-500/10 text-red-500 rounded-xl hover:bg-red-500/20 transition-colors"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  )}
                </div>
              </div>
              
              {selectedTeacher && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="grid grid-cols-1 md:grid-cols-2 gap-4"
                >
                  <Input 
                    label="New Username" 
                    placeholder="New teacher username" 
                    value={teacherUsername}
                    onChange={(e: any) => setTeacherUsername(e.target.value)}
                  />
                  <Input 
                    label="New Password" 
                    type="password" 
                    placeholder="New teacher password" 
                    value={teacherPassword}
                    onChange={(e: any) => setTeacherPassword(e.target.value)}
                  />
                  <Button onClick={handleTeacherUpdate} className="md:col-span-2" disabled={loading}>
                    Update Teacher Credentials
                  </Button>
                </motion.div>
              )}
            </div>
          )}
        </section>

        {teacherToDelete && (
          <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl space-y-4">
            <p className="text-xs text-red-400 font-medium">Are you sure you want to remove this teacher?</p>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1 py-2 text-xs" onClick={() => setTeacherToDelete(null)}>Cancel</Button>
              <Button variant="danger" className="flex-1 py-2 text-xs" onClick={handleDeleteTeacher} disabled={loading}>Remove</Button>
            </div>
          </div>
        )}

        <div className="h-px bg-white/10" />

        <section className="space-y-6">
          <h3 className="text-amber-500 font-bold text-xs uppercase tracking-widest flex items-center gap-2">
            <BookOpen className="w-4 h-4" /> Student Management
          </h3>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-white/70 ml-1">Select Student</label>
              <select 
                value={selectedStudent}
                onChange={(e) => setSelectedStudent(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
              >
                <option value="" className="bg-[#111]">Choose a student...</option>
                {students.map(s => <option key={s.id} value={s.id} className="bg-[#111]">{s.name} ({s.username})</option>)}
              </select>
            </div>
            
            {selectedStudent && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="grid grid-cols-1 md:grid-cols-2 gap-4"
              >
                <Input 
                  label="New Username" 
                  placeholder="New student username" 
                  value={studentUsername}
                  onChange={(e: any) => setStudentUsername(e.target.value)}
                />
                <Input 
                  label="New Password" 
                  type="password" 
                  placeholder="New student password" 
                  value={studentPassword}
                  onChange={(e: any) => setStudentPassword(e.target.value)}
                />
                <Button onClick={handleStudentUpdate} className="md:col-span-2" disabled={loading}>
                  Update Student Credentials
                </Button>
              </motion.div>
            )}
          </div>
        </section>

        <div className="h-px bg-white/10" />

        {status && (
          <div className={cn(
            "p-4 rounded-xl flex items-center text-sm",
            status.type === 'success' ? "bg-green-500/10 text-green-400 border border-green-500/20" : "bg-red-500/10 text-red-400 border border-red-500/20"
          )}>
            {status.type === 'success' ? <CheckCircle2 className="w-4 h-4 mr-2" /> : <AlertCircle className="w-4 h-4 mr-2" />}
            {status.message}
          </div>
        )}
      </div>
    </Modal>
  );
};

const MarksEditModal = ({ student, examConfigs, onClose }: { student: Student, examConfigs: Record<string, number>, onClose: () => void }) => {
  const { refreshData } = useAuth();
  const [selectedExam, setSelectedExam] = useState('FA1');
  const subjects = BRANCH_SUBJECTS[student.branch] || [];
  const [marks, setMarks] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);

  const maxMarks = examConfigs[selectedExam] || 100;

  useEffect(() => {
    const initialMarks: Record<string, number> = {};
    subjects.forEach(sub => {
      initialMarks[sub] = student.marks?.[selectedExam]?.[sub] ?? 0;
    });
    setMarks(initialMarks);
  }, [selectedExam, student.marks, subjects]);

  const handleSave = async () => {
    setLoading(true);
    try {
      const res = await fetchApi('/api/students/marks', {
        method: 'POST',
        body: JSON.stringify({ studentId: student.id, examId: selectedExam, marks })
      });
      if (res.ok) {
        refreshData();
        onClose();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title={`Edit Marks: ${student.name}`} onClose={onClose}>
      <div className="space-y-6 mb-8 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
        <div className="space-y-2">
          <label className="text-xs font-bold text-white/40 uppercase">Select Exam</label>
          <div className="relative">
            <select 
              value={selectedExam} 
              onChange={(e) => setSelectedExam(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-amber-500 transition-colors appearance-none"
            >
              {EXAMS.map(e => <option key={e} value={e} className="bg-[#111]">{e}</option>)}
            </select>
            <BookOpen className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-amber-500 pointer-events-none" />
          </div>
        </div>

        <div className="space-y-4">
          <label className="text-xs font-black text-white/50 uppercase tracking-widest">Subject Marks (Max {maxMarks})</label>
          {subjects.map((subject) => (
            <div key={subject} className="flex items-center gap-4 p-4 bg-black/40 rounded-2xl border border-white/10 min-w-0">
              <div className="flex-1 text-[13px] font-black text-white/90 uppercase tracking-tight truncate" title={subject}>{subject}</div>
              <input 
                type="number" 
                value={marks[subject] || 0}
                min="0"
                max={maxMarks}
                onChange={(e) => setMarks({ ...marks, [subject]: Math.min(maxMarks, Math.max(0, parseInt(e.target.value) || 0)) })}
                className="w-24 bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-center text-lg font-black text-gold focus:outline-none focus:ring-4 focus:ring-gold/20 transition-all font-mono"
              />
            </div>
          ))}
        </div>
      </div>
      <Button onClick={handleSave} className="w-full py-4" disabled={loading}>
        {loading ? "Saving..." : "Update Academic Record"}
      </Button>
    </Modal>
  );
};

const StudentCredentialsModal = ({ student, onClose }: { student: Student, onClose: () => void }) => {
  const { refreshData } = useAuth();
  const [username, setUsername] = useState(student.username);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) {
      setError('Username cannot be empty');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetchApi('/api/head/update-student', {
        method: 'POST',
        body: JSON.stringify({ 
          studentId: student.id, 
          newUsername: username, 
          newPassword: password 
        })
      });
      if (res.ok) {
        refreshData();
        onClose();
      } else {
        const data = await res.json();
        setError(data.message || 'Update failed');
      }
    } catch (err) {
      setError('Connection error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title={`Edit Student: ${student.name}`} onClose={onClose}>
      <form onSubmit={handleUpdate} className="space-y-8">
        <div className="space-y-6">
            <Input 
              label="Student ID (Username)" 
              placeholder="Enter new ID..." 
              value={username} 
              onChange={(e: any) => setUsername(e.target.value)} 
              required 
            />
            <Input 
              label="New Password" 
              type="password" 
              placeholder="Enter new password..." 
              value={password} 
              onChange={(e: any) => setPassword(e.target.value)} 
            />
        </div>
        
        <GlassCard className="bg-blue-500/5 border-blue-500/20 p-6 rounded-3xl">
          <p className="text-[10px] text-blue-400 font-black uppercase tracking-[0.3em] mb-3 flex items-center gap-3">
            <ShieldCheck className="w-4 h-4 animate-pulse" /> Security Notice
          </p>
          <p className="text-[11px] text-white/40 leading-relaxed font-medium italic">
            Changes to student IDs will update across the entire school system immediately.
          </p>
        </GlassCard>

        {error && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-red-500/10 border border-red-500/20 p-4 rounded-2xl flex items-center text-red-500 text-xs font-black uppercase tracking-widest"
          >
            <AlertCircle className="w-5 h-5 mr-3 shrink-0" /> {error}
          </motion.div>
        )}
        
        <div className="flex gap-4">
          <Button variant="outline" type="button" className="flex-1 h-14 rounded-2xl" onClick={onClose}>Cancel</Button>
          <Button variant="gold" type="submit" className="flex-2 h-14 rounded-2xl shadow-gold-glow" disabled={loading}>
            {loading ? "Saving..." : "Update Student"}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

const ExamConfigModal = ({ configs, onClose }: { configs: Record<string, number>, onClose: () => void }) => {
  const { refreshData } = useAuth();
  const [loading, setLoading] = useState(false);
  const [localConfigs, setLocalConfigs] = useState(configs);

  const handleSave = async () => {
    setLoading(true);
    try {
      const promises = Object.entries(localConfigs).map(([examId, maxMarks]) => 
        fetchApi('/api/exams/config', {
          method: 'POST',
          body: JSON.stringify({ examId, maxMarks })
        })
      );
      await Promise.all(promises);
      refreshData();
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title="Exam Configuration" onClose={onClose}>
      <div className="space-y-6 mb-8">
        <p className="text-sm text-white/60 font-medium">Set the maximum marks for each examination type. This will be visible across all institutional neural links.</p>
        <div className="grid grid-cols-2 gap-6">
          {EXAMS.map(exam => (
            <div key={exam} className="space-y-3">
              <label className="text-[10px] font-black text-gold/60 uppercase tracking-[0.2em]">{exam} Max Cap</label>
              <input 
                type="number" 
                value={localConfigs[exam] || 100}
                onChange={(e) => setLocalConfigs({ ...localConfigs, [exam]: parseInt(e.target.value) || 0 })}
                className="w-full bg-black/40 border border-white/20 rounded-2xl px-6 py-4 text-white text-xl font-mono font-black focus:outline-none focus:ring-4 focus:ring-gold/10 transition-all shadow-inner"
              />
            </div>
          ))}
        </div>
      </div>
      <Button onClick={handleSave} className="w-full py-4" disabled={loading}>
        {loading ? "Saving Configuration..." : "Save All Changes"}
      </Button>
    </Modal>
  );
};

const CertificateModal = ({ student, examId = 'FA1', examConfigs, onClose }: { student: Student, examId?: string, examConfigs: Record<string, number>, onClose: () => void }) => {
  const [config, setConfig] = useState<any>(null);
  
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const res = await fetchApi('/api/head/cert-config');
        if (res.ok) setConfig(await res.json());
      } catch (err) {
        console.error(err);
      }
    };
    fetchConfig();
  }, []);

  const examMarks = student.marks?.[examId] || {};
  const subjects = BRANCH_SUBJECTS[student.branch] || [];
  const totalMarks = (Object.values(examMarks) as number[]).reduce((a: number, b: number) => a + b, 0);
  const maxMarksPerSubject = examConfigs[examId] || 100;
  const totalPossible = subjects.length * maxMarksPerSubject;
  const avg = totalPossible > 0 ? (totalMarks / totalPossible) * 100 : 0;
  const remarks = avg >= 90 ? "Outstanding" : avg >= 80 ? "Excellent" : avg >= 70 ? "Very Good" : "Good";

  const handlePrint = () => {
    window.print();
  };

  const templateColors: Record<string, string> = {
    'Modern': 'from-blue-900 via-amber-500 to-blue-900',
    'Classic': 'from-amber-700 via-yellow-900 to-amber-700',
    'Playful': 'from-emerald-500 via-teal-600 to-emerald-500',
    'Standard': 'from-slate-700 via-navy-900 to-slate-700'
  };

  const activeColor = config?.template ? templateColors[config.template] : 'from-blue-900 via-amber-500 to-blue-900';
  const customAccentColor = config?.template === 'Modern' ? config.templateOptions?.accentColor : null;
  const borderWidth = config?.template === 'Standard' ? config.templateOptions?.borderWidth : 12;

  const renderSealOrIcon = () => {
    if (config?.template === 'Classic') {
      const sealColor = config.templateOptions?.sealType === 'Silver' ? 'text-slate-400' : 
                        config.templateOptions?.sealType === 'Bronze' ? 'text-amber-700' : 'text-amber-500';
      return <Award className={cn("w-16 h-16", sealColor)} />;
    }
    if (config?.template === 'Playful') {
      const Icon = config.templateOptions?.iconType === 'Trophy' ? Trophy : 
                   config.templateOptions?.iconType === 'Medal' ? Medal : Star;
      return <Icon className="w-16 h-16 text-amber-500" />;
    }
    return <Award className="w-16 h-16 text-amber-500" />;
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md overflow-y-auto">
      <div className="absolute top-6 right-6 flex gap-4 no-print">
        <Button variant="gold" onClick={handlePrint}>
          <Printer className="w-4 h-4 mr-2" /> Print
        </Button>
        <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors text-white">
          <X className="w-6 h-6" />
        </button>
      </div>

      <motion.div 
        initial={{ scale: 0.8, opacity: 0, rotateY: 45 }}
        animate={{ scale: 1, opacity: 1, rotateY: 0 }}
        className="bg-white text-[#0a0a0f] w-full max-w-4xl p-8 md:p-16 rounded-[40px] shadow-[0_0_100px_rgba(245,158,11,0.2)] relative overflow-hidden print:m-0 print:p-8 print:shadow-none print:rounded-none"
      >
        {/* Decorative elements */}
        <div 
          className={cn("absolute top-0 left-0 w-full h-4", !customAccentColor && "bg-gradient-to-r", !customAccentColor && activeColor)} 
          style={customAccentColor ? { backgroundColor: customAccentColor } : {}}
        />
        <div 
          className={cn("absolute bottom-0 left-0 w-full h-4", !customAccentColor && "bg-gradient-to-r", !customAccentColor && activeColor)} 
          style={customAccentColor ? { backgroundColor: customAccentColor } : {}}
        />
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-amber-500/5 rounded-full blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-blue-900/5 rounded-full blur-3xl" />

        <div 
          className="relative border-double border-amber-500/20 p-8 md:p-12 rounded-[32px]"
          style={{ borderWidth: `${borderWidth}px` }}
        >
          <div className="text-center space-y-8">
            <div className="flex flex-col items-center gap-4">
              <div className="w-24 h-24 bg-gradient-to-br from-blue-900 to-amber-500 rounded-2xl flex items-center justify-center shadow-xl mb-2">
                <School className="w-12 h-12 text-white" />
              </div>
              <div>
                <h1 className="text-xl md:text-2xl font-black tracking-tighter text-blue-900">S.V.S.N SIDDHARTHA INSTITUTIONS</h1>
                <p className="text-amber-600 font-bold tracking-[0.3em] text-xs uppercase mt-1">{student.branch} BRANCH</p>
              </div>
            </div>

            <div className="space-y-4">
              <h2 className="text-3xl md:text-4xl font-serif italic text-blue-900">Certificate of Achievement</h2>
              <p className="text-sm text-gray-500 max-w-lg mx-auto">This official document is proudly presented to</p>
            </div>

            <div className="py-8">
              <h3 className="text-2xl md:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-900 to-amber-600 uppercase tracking-tight">
                {student.name}
              </h3>
              <div className="w-48 h-1 bg-amber-500 mx-auto mt-4 rounded-full" />
            </div>

            <div className="max-w-2xl mx-auto text-center space-y-6">
              <p className="text-xl leading-relaxed text-gray-600">
                For demonstrating exceptional academic performance in <span className="font-bold text-blue-900">{student.class} {student.section}</span> during the <span className="font-bold text-amber-600">{examId}</span> examination.
              </p>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 py-6">
                <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100">
                  <p className="text-[10px] uppercase font-bold text-blue-400 mb-1">Percentage</p>
                  <p className="text-2xl font-black text-blue-900">{avg.toFixed(1)}%</p>
                </div>
                <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100">
                  <p className="text-[10px] uppercase font-bold text-amber-400 mb-1">Remarks</p>
                  <p className="text-2xl font-black text-amber-600">{remarks}</p>
                </div>
                <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100">
                  <p className="text-[10px] uppercase font-bold text-blue-400 mb-1">Rank</p>
                  <p className="text-2xl font-black text-blue-900">A+</p>
                </div>
                <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100">
                  <p className="text-[10px] uppercase font-bold text-amber-400 mb-1">Status</p>
                  <p className="text-2xl font-black text-amber-600">Pass</p>
                </div>
              </div>

              {config?.aiPrompt && (
                <div className="py-4 text-left">
                  <p className="text-[10px] font-bold text-gray-400 uppercase mb-2">AI Remarks</p>
                  <p className="text-sm italic text-gray-600 bg-amber-50 p-4 rounded-xl border border-amber-100">
                    {config.aiPrompt} Student {student.name} has achieved {avg.toFixed(1)}% in {examId}.
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-col md:flex-row justify-between items-end pt-12 gap-8">
              <div className="text-left space-y-2 w-full md:w-auto">
                <div className="w-48 h-px bg-gray-300 mb-2" />
                <p className="font-bold text-blue-900">INSTITUTION HEAD</p>
                <p className="text-xs text-gray-400">S.V.S.N SIDDHARTHA</p>
              </div>
              
              <div className="relative w-32 h-32 flex items-center justify-center">
                <div className="absolute inset-0 border-2 border-amber-500/20 rounded-full animate-spin-slow" />
                {renderSealOrIcon()}
              </div>

              <div className="text-right space-y-2 w-full md:w-auto">
                <div className="w-48 h-px bg-gray-300 mb-2" />
                <p className="font-bold text-blue-900">CLASS TEACHER</p>
                <p className="text-xs text-gray-400">ACADEMIC YEAR 2025-26</p>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; }
          .fixed { position: relative !important; background: white !important; padding: 0 !important; }
          .backdrop-blur-md { backdrop-filter: none !important; }
        }
        @keyframes spin-slow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .animate-spin-slow {
          animation: spin-slow 12s linear infinite;
        }
      `}</style>
    </div>
  );
};

const CertificatePreview = ({ config }: { config: any }) => {
  const templateColors: Record<string, string> = {
    'Modern': 'from-blue-900 via-amber-500 to-blue-900',
    'Classic': 'from-amber-700 via-yellow-900 to-amber-700',
    'Playful': 'from-emerald-500 via-teal-600 to-emerald-500',
    'Standard': 'from-slate-700 via-navy-900 to-slate-700'
  };

  const activeColor = config?.template ? templateColors[config.template] : 'from-blue-900 via-amber-500 to-blue-900';
  const customAccentColor = config?.template === 'Modern' ? config.templateOptions?.accentColor : null;
  const borderWidth = config?.template === 'Standard' ? config.templateOptions?.borderWidth : 12;

  const renderSealOrIcon = () => {
    if (config?.template === 'Classic') {
      const sealColor = config.templateOptions?.sealType === 'Silver' ? 'text-slate-400' : 
                        config.templateOptions?.sealType === 'Bronze' ? 'text-amber-700' : 'text-amber-500';
      return <Award className={cn("w-8 h-8", sealColor)} />;
    }
    if (config?.template === 'Playful') {
      const Icon = config.templateOptions?.iconType === 'Trophy' ? Trophy : 
                   config.templateOptions?.iconType === 'Medal' ? Medal : Star;
      return <Icon className="w-8 h-8 text-amber-500" />;
    }
    return <Award className="w-8 h-8 text-amber-500" />;
  };

  return (
    <div className="bg-white text-[#0a0a0f] w-full aspect-[1.414/1] p-4 rounded-2xl shadow-xl relative overflow-hidden scale-75 origin-top">
      <div 
        className={cn("absolute top-0 left-0 w-full h-1", !customAccentColor && "bg-gradient-to-r", !customAccentColor && activeColor)} 
        style={customAccentColor ? { backgroundColor: customAccentColor } : {}}
      />
      <div 
        className={cn("absolute bottom-0 left-0 w-full h-1", !customAccentColor && "bg-gradient-to-r", !customAccentColor && activeColor)} 
        style={customAccentColor ? { backgroundColor: customAccentColor } : {}}
      />
      
      <div 
        className="relative border-double border-amber-500/10 p-4 h-full rounded-xl flex flex-col items-center justify-between text-center"
        style={{ borderWidth: `${borderWidth / 4}px` }}
      >
        <div className="space-y-1">
          <School className="w-6 h-6 text-blue-900 mx-auto" />
          <h4 className="text-[8px] font-black text-blue-900 uppercase">S.V.S.N SIDDHARTHA INSTITUTIONS</h4>
        </div>

        <div className="space-y-1">
          <h5 className="text-[12px] font-serif italic text-blue-900">Certificate of Achievement</h5>
          <div className="w-12 h-0.5 bg-amber-500 mx-auto rounded-full" />
        </div>

        <div className="space-y-1">
          <p className="text-[6px] text-gray-400 uppercase">Presented to</p>
          <p className="text-[10px] font-black text-blue-900 uppercase">STUDENT NAME</p>
        </div>

        <div className="flex justify-between w-full px-4 items-end">
          <div className="w-12 h-px bg-gray-200" />
          {renderSealOrIcon()}
          <div className="w-12 h-px bg-gray-200" />
        </div>
      </div>
    </div>
  );
};

const CertificateConfigModal = ({ onClose }: { onClose: () => void }) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showPreview, setShowPreview] = useState(false);
  const [showVisualPreview, setShowVisualPreview] = useState(true);
  const [config, setConfig] = useState({
    template: 'Modern',
    requiredFields: ['name', 'class', 'section', 'marks'],
    aiPrompt: '',
    templateOptions: {} as any
  });

  useEffect(() => {
    fetchConfig();
  }, []);

  const fetchConfig = async () => {
    try {
      const res = await fetchApi('/api/head/cert-config');
      if (res.ok) {
        const data = await res.json();
        setConfig(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!config.aiPrompt || config.aiPrompt.length < 10) {
      newErrors.aiPrompt = "AI Prompt must be at least 10 characters.";
    }
    if (config.requiredFields.length === 0) {
      newErrors.requiredFields = "Select at least one required field.";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      await fetchApi('/api/head/cert-config', {
        method: 'POST',
        body: JSON.stringify(config)
      });
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const renderTemplateOptions = () => {
    switch (config.template) {
      case 'Modern':
        return (
          <div className="space-y-2">
            <label className="text-xs font-bold text-white/40 uppercase">Accent Color</label>
            <input 
              type="color"
              value={config.templateOptions?.accentColor || '#f59e0b'}
              onChange={(e) => setConfig({
                ...config,
                templateOptions: { ...config.templateOptions, accentColor: e.target.value }
              })}
              className="w-full h-12 bg-white/5 border border-white/10 rounded-xl px-2 py-1 cursor-pointer"
            />
          </div>
        );
      case 'Classic':
        return (
          <div className="space-y-2">
            <label className="text-xs font-bold text-white/40 uppercase">Seal Type</label>
            <select 
              value={config.templateOptions?.sealType || 'Gold'}
              onChange={(e) => setConfig({
                ...config,
                templateOptions: { ...config.templateOptions, sealType: e.target.value }
              })}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            >
              <option value="Gold" className="bg-[#111]">Gold Seal</option>
              <option value="Silver" className="bg-[#111]">Silver Seal</option>
              <option value="Bronze" className="bg-[#111]">Bronze Seal</option>
            </select>
          </div>
        );
      case 'Playful':
        return (
          <div className="space-y-2">
            <label className="text-xs font-bold text-white/40 uppercase">Main Icon</label>
            <select 
              value={config.templateOptions?.iconType || 'Star'}
              onChange={(e) => setConfig({
                ...config,
                templateOptions: { ...config.templateOptions, iconType: e.target.value }
              })}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            >
              <option value="Star" className="bg-[#111]">Star</option>
              <option value="Trophy" className="bg-[#111]">Trophy</option>
              <option value="Medal" className="bg-[#111]">Medal</option>
            </select>
          </div>
        );
      case 'Standard':
        return (
          <div className="space-y-2">
            <label className="text-xs font-bold text-white/40 uppercase">Border Width (px)</label>
            <input 
              type="number"
              min="4"
              max="24"
              value={config.templateOptions?.borderWidth || 12}
              onChange={(e) => setConfig({
                ...config,
                templateOptions: { ...config.templateOptions, borderWidth: parseInt(e.target.value) }
              })}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            />
          </div>
        );
      default:
        return null;
    }
  };

  if (loading) return <Modal title="Certificate Settings" onClose={onClose}><div className="p-10 text-center text-white">Loading...</div></Modal>;

  return (
    <Modal title="Certificate Settings" onClose={onClose}>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-xs font-bold text-white/40 uppercase">Template Design</label>
              <select 
                value={config.template}
                onChange={(e) => setConfig({ ...config, template: e.target.value, templateOptions: {} })}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
              >
                <option value="Modern" className="bg-[#111]">Modern & Minimal</option>
                <option value="Classic" className="bg-[#111]">Classic Professional</option>
                <option value="Playful" className="bg-[#111]">Playful & Fun</option>
                <option value="Standard" className="bg-[#111]">Standard Academic</option>
              </select>
            </div>
            {renderTemplateOptions()}
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-white/40 uppercase">Required Data Fields</label>
            {errors.requiredFields && <p className="text-red-500 text-[10px] font-bold">{errors.requiredFields}</p>}
            <div className="grid grid-cols-2 gap-3">
              {['name', 'class', 'section', 'marks', 'percentage', 'remarks'].map(field => (
                <label key={field} className="flex items-center gap-3 p-3 bg-white/5 rounded-xl border border-white/10 cursor-pointer hover:bg-white/10 transition-colors">
                  <input 
                    type="checkbox"
                    checked={config.requiredFields.includes(field)}
                    onChange={(e) => {
                      const newFields = e.target.checked 
                        ? [...config.requiredFields, field]
                        : config.requiredFields.filter(f => f !== field);
                      setConfig({ ...config, requiredFields: newFields });
                    }}
                    className="w-4 h-4 rounded border-white/20 bg-transparent text-amber-500 focus:ring-0"
                  />
                  <span className="text-sm capitalize text-white">{field}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-xs font-bold text-white/40 uppercase">AI Message Configuration</label>
              <button 
                onClick={() => setShowPreview(!showPreview)}
                className="text-[10px] font-bold text-amber-500 hover:text-amber-400 transition-colors uppercase"
              >
                {showPreview ? "Hide Preview" : "Show Preview"}
              </button>
            </div>
            {errors.aiPrompt && <p className="text-red-500 text-[10px] font-bold">{errors.aiPrompt}</p>}
            <textarea 
              value={config.aiPrompt}
              onChange={(e) => setConfig({ ...config, aiPrompt: e.target.value })}
              placeholder="Describe how the AI should generate the congratulatory message..."
              className={cn(
                "w-full h-32 bg-white/5 border rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50 resize-none transition-colors",
                errors.aiPrompt ? "border-red-500/50" : "border-white/10"
              )}
            />
            
            {showPreview && config.aiPrompt && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 bg-amber-500/5 border border-amber-500/20 rounded-xl space-y-2"
              >
                <p className="text-[10px] font-bold text-amber-500/60 uppercase">Sample AI Output</p>
                <p className="text-sm italic text-white/70 leading-relaxed">
                  "{config.aiPrompt} Student John Doe has achieved 95.5% in FA1 examination. Their performance is truly outstanding."
                </p>
              </motion.div>
            )}
          </div>
        </div>

        <div className="hidden lg:block space-y-4">
          <div className="flex justify-between items-center">
            <label className="text-xs font-bold text-white/40 uppercase">Visual Preview</label>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <span className="text-[10px] text-white/40 font-bold uppercase">Live Preview</span>
            </div>
          </div>
          <div className="bg-black/20 rounded-3xl p-8 border border-white/5 min-h-[400px] flex items-center justify-center overflow-hidden">
            <CertificatePreview config={config} />
          </div>
          <p className="text-[10px] text-white/30 text-center italic">
            This is a scaled-down representation of how your certificates will look.
          </p>
        </div>
      </div>

      <div className="flex gap-4 mt-8">
        <Button variant="outline" onClick={onClose} className="flex-1 py-4">Cancel</Button>
        <Button onClick={handleSave} className="flex-[2] py-4" disabled={saving}>
          {saving ? "Saving..." : "Apply Settings"}
        </Button>
      </div>
    </Modal>
  );
};

// --- Main App ---

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login/:branchId" element={<ActualLoginPage />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
