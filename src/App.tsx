import React, { useState, useEffect, createContext, useContext, useMemo, useCallback } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, Navigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  School, 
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
      const [examRes, studentRes] = await Promise.all([
        fetchApi('/api/exams/config'),
        fetchApi('/api/students')
      ]);
      if (examRes.ok) setExamConfigs(await examRes.json());
      if (studentRes.ok) setStudents(await studentRes.json());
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
    if (user) {
      refreshData();
    }
  }, [user]);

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

const GlassCard = React.memo(({ children, className, onClick, ...props }: any) => (
  <motion.div 
    whileHover={onClick ? { scale: 1.01, translateY: -2 } : {}}
    whileTap={onClick ? { scale: 0.98 } : {}}
    onClick={onClick}
    className={cn(
      "bg-[#1e1e22] backdrop-blur-md border border-white/20 rounded-[28px] shadow-sm overflow-hidden",
      onClick && "cursor-pointer",
      className
    )}
    {...props}
  >
    {children}
  </motion.div>
));

const Button = React.memo(({ children, className, variant = 'primary', ...props }: any) => {
  const variants = {
    primary: "bg-blue-800 text-white hover:bg-blue-700 shadow-lg",
    gold: "bg-amber-500 text-black font-bold hover:bg-amber-400 shadow-lg shadow-amber-500/20",
    outline: "border border-white/30 text-white hover:bg-white/10",
    ghost: "text-zinc-400 hover:text-white hover:bg-white/10",
    danger: "bg-red-600 text-white hover:bg-red-700"
  };
  return (
    <button 
      className={cn("px-6 py-3 rounded-full font-bold transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center tracking-wide text-sm", variants[variant as keyof typeof variants], className)}
      {...props}
    >
      {children}
    </button>
  );
});

const Input = React.memo(({ label, icon: Icon, ...props }: any) => (
  <div className="space-y-1.5">
    {label && <label className="text-sm font-semibold text-zinc-300 ml-1">{label}</label>}
    <div className="relative">
      {Icon && <Icon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />}
      <input 
        className={cn(
          "w-full bg-[#2a2a30] border border-white/20 rounded-xl py-3 text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-all",
          Icon ? "pl-11 pr-4" : "px-4"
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
    // Automatically logout when reaching the main entry screen
    logout();
  }, [logout]);

  return (
    <div className="min-h-screen bg-[#121214] flex flex-col items-center justify-center p-6 relative overflow-y-auto">
      <div className="absolute inset-0 bg-blue-500/5 blur-[120px] rounded-full translate-x-1/2 -translate-y-1/2" />
      
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md space-y-12 relative z-10"
      >
        <div className="text-center space-y-4">
          <div className="w-20 h-20 bg-[#1e1e22] border border-white/20 rounded-3xl mx-auto flex items-center justify-center shadow-2xl">
            <img src="/logo.svg" alt="Logo" className="w-12 h-12" referrerPolicy="no-referrer" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white tracking-tight uppercase px-4 leading-tight">S.V.S.N Siddhartha Institutions</h1>
            <p className="text-zinc-400 text-xs mt-2 uppercase tracking-[0.2em] font-bold">Portals Gateway</p>
          </div>
        </div>

        <div className="space-y-6">
          {/* Head Administration First */}
          <div className="pb-6 border-b border-white/5">
            <motion.button
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              onClick={() => navigate('/login-head')}
              className="w-full p-6 bg-gradient-to-br from-amber-500/10 to-transparent border border-amber-500/20 rounded-[28px] hover:from-amber-500/20 transition-all flex items-center gap-4 text-left active:scale-95 group shadow-xl"
            >
              <div className="w-14 h-14 bg-amber-500 rounded-2xl flex items-center justify-center text-black shadow-[0_0_20px_rgba(245,158,11,0.3)] group-hover:scale-110 transition-transform">
                <Lock className="w-7 h-7" />
              </div>
              <div className="flex-1">
                <h3 className="font-black text-xl text-white uppercase tracking-tight">Head Administration</h3>
                <p className="text-[10px] text-amber-500/60 uppercase tracking-[0.2em] font-black mt-1">
                  Protected Management Entry
                </p>
              </div>
              <ChevronRight className="w-6 h-6 text-amber-500/40 group-hover:text-amber-500 transition-all" />
            </motion.button>
          </div>

          {/* Branches (Students & Teachers) */}
          <div className="space-y-3">
            <p className="text-[10px] text-zinc-500 uppercase tracking-[0.3em] font-black text-center mb-4">Academic Branches</p>
            {BRANCHES.map((branch, idx) => (
              <motion.button
                key={branch.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 + (idx * 0.1) }}
                onClick={() => navigate(`/login/${branch.id}?role=STUDENT`)}
                className="w-full group p-5 bg-[#1e1e22] border border-white/10 rounded-[28px] hover:bg-zinc-800 transition-all flex items-center gap-4 text-left active:scale-95"
              >
                <div className="w-12 h-12 bg-black border border-white/10 rounded-2xl flex items-center justify-center text-white/80 group-hover:text-amber-400 group-hover:scale-110 transition-all">
                  <branch.icon className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-lg text-white">{branch.name}</h3>
                  <p className="text-[10px] text-zinc-400 uppercase tracking-widest leading-none mt-1">
                    Student & Teacher Portal
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-zinc-400 group-hover:text-amber-400 transition-colors" />
              </motion.button>
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

const HeadLoginPage = () => {
  const navigate = useNavigate();
  const { user, login } = useAuth();
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'PHONE' | 'SECURITY_CHECKS' | 'OTP'>('PHONE');
  const [securityStep, setSecurityStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [serverMessage, setServerMessage] = useState('');
  const [testOtp, setTestOtp] = useState<string | null>(null);

  const securityLayers = [
    { name: "NEURAL HANDSHAKE", icon: Fingerprint, delay: 600 },
    { name: "QUANTUM ENCRYPTION", icon: ShieldCheck, delay: 800 },
    { name: "BIOMETRIC OVERRIDE", icon: Eye, delay: 500 },
    { name: "CENTRAL FIREWALL AUTH", icon: Lock, delay: 700 },
    { name: "SATELLITE DOWNLINK", icon: Globe, delay: 900 },
    { name: "IDENTITY FRAGMENT RECOVERY", icon: Users, delay: 600 },
    { name: "CRYPTOGRAPHIC VALIDATION", icon: Key, delay: 800 },
    { name: "PROTOCOL FINALIZATION", icon: Zap, delay: 500 }
  ];

  useEffect(() => {
    if (user && user.role === 'HEAD') {
      navigate('/dashboard');
    }
  }, [user, navigate]);

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (phoneNumber.length < 10) {
      setError('Invalid system identity number');
      return;
    }
    setLoading(true);
    setError('');
    
    try {
      const response = await fetchApi('/api/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ phoneNumber })
      });
      
      if (response.ok) {
        const data = await response.json();
        setServerMessage(data.message);
        if (data.debug_otp) {
          setTestOtp(data.debug_otp);
        }
        setStep('SECURITY_CHECKS');
        startSecurityChecks();
      } else {
        const data = await response.json();
        setError(data.message || 'Identity broadcast failure');
      }
    } catch (err) {
      setError('Neural network error');
    } finally {
      setLoading(false);
    }
  };

  const startSecurityChecks = async () => {
    for (let i = 0; i < securityLayers.length; i++) {
        setSecurityStep(i);
        await new Promise(r => setTimeout(r, securityLayers[i].delay));
    }
    setStep('OTP');
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length !== 6) {
      setError('Invalid Access Token');
      return;
    }
    setLoading(true);
    setError('');

    try {
      const response = await fetchApi('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ phoneNumber, otp })
      });

      const data = await response.json();
      if (response.ok) {
        localStorage.setItem('branch', 'Techno');
        login(data.user, data.token);
        navigate('/dashboard');
      } else {
        setError(data.message || 'System Rejection: Access Denied');
      }
    } catch (err) {
      setError('Core Link Failure');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] flex flex-col items-center justify-center p-6 relative overflow-hidden font-sans">
      {/* 2070 Futuristic Grid Background */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-amber-500/5 via-transparent to-transparent opacity-30" />
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]" />
      </div>

      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-lg relative z-10"
      >
        <div className="text-center mb-12">
            <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
                className="w-24 h-24 border-2 border-amber-500/20 rounded-full mx-auto mb-6 flex items-center justify-center relative"
            >
                <div className="absolute inset-0 border-t-2 border-amber-500 rounded-full animate-pulse shadow-[0_0_15px_rgba(245,158,11,0.5)]" />
                <div className="w-16 h-16 bg-amber-500 rounded-2xl flex items-center justify-center text-black shadow-[0_0_30px_rgba(245,158,11,0.4)]">
                    <ShieldCheck className="w-8 h-8" />
                </div>
            </motion.div>
            <h1 className="text-3xl font-black text-white uppercase tracking-[-0.05em] mb-2 italic">Protocol 2070</h1>
            <p className="text-amber-500/60 text-[10px] font-black uppercase tracking-[0.5em]">High-Tier Administration Portal</p>
        </div>

        <AnimatePresence mode="wait">
            {step === 'PHONE' && (
                <motion.div
                    key="phone"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                >
                    <GlassCard className="p-8 border-amber-500/20 bg-amber-500/5 bg-opacity-20">
                        <div className="flex items-center gap-4 mb-10 pb-6 border-b border-white/5">
                            <div className="p-3 bg-amber-500/10 rounded-xl text-amber-500">
                                <Activity className="w-6 h-6" />
                            </div>
                            <div>
                                <h3 className="text-white font-black uppercase tracking-tight text-lg">System Identity</h3>
                                <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest leading-none mt-1">Verification Required</p>
                            </div>
                        </div>

                        <form onSubmit={handlePhoneSubmit} className="space-y-6">
                            <div className="space-y-3">
                                <label className="text-[10px] uppercase font-black text-zinc-500 ml-4 tracking-[0.3em]">Administrator Number</label>
                                <div className="relative group">
                                    <input 
                                        type="tel"
                                        value={phoneNumber}
                                        onChange={(e) => setPhoneNumber(e.target.value)}
                                        placeholder="+91 00000 00000"
                                        className="w-full h-16 bg-black border-2 border-white/5 rounded-[24px] px-8 text-xl focus:outline-none focus:border-amber-500/50 transition-all font-black text-white placeholder:text-zinc-800 tracking-widest text-center shadow-inner"
                                        required
                                    />
                                    <div className="absolute inset-0 rounded-[24px] pointer-events-none group-focus-within:shadow-[0_0_20px_rgba(245,158,11,0.1)] transition-all" />
                                </div>
                            </div>

                            {error && (
                                <motion.div 
                                    initial={{ scale: 0.9, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    className="flex items-center gap-2 justify-center bg-red-500/10 p-4 rounded-xl border border-red-500/20"
                                >
                                    <AlertCircle className="w-4 h-4 text-red-500" />
                                    <p className="text-red-500 text-[10px] font-black uppercase tracking-widest">{error}</p>
                                </motion.div>
                            )}

                            <Button type="submit" variant="gold" className="w-full h-16 text-sm uppercase tracking-[0.3em] font-black shadow-[0_10px_30px_rgba(245,158,11,0.2)]">
                                Initiate Handshake
                            </Button>
                        </form>
                    </GlassCard>
                </motion.div>
            )}

            {step === 'SECURITY_CHECKS' && (
                <motion.div
                    key="security"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 1.05 }}
                    className="space-y-4"
                >
                    <GlassCard className="p-8 border-amber-500/30 bg-black/40">
                        <div className="text-center mb-8">
                            <h3 className="text-white font-black uppercase tracking-[0.2em] mb-2">Multilayer Validation</h3>
                            <div className="flex gap-1 justify-center">
                                {securityLayers.map((_, i) => (
                                    <div key={i} className={cn(
                                        "h-1.5 w-8 rounded-full transition-all duration-500",
                                        i <= securityStep ? "bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.5)]" : "bg-white/5"
                                    )} />
                                ))}
                            </div>
                        </div>

                        <div className="space-y-3">
                            {securityLayers.map((layer, i) => (
                                <motion.div 
                                    key={layer.name}
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ 
                                        opacity: i <= securityStep ? 1 : 0.3,
                                        x: i <= securityStep ? 0 : -10
                                    }}
                                    className={cn(
                                        "flex items-center gap-4 p-4 rounded-2xl border transition-all",
                                        i === securityStep ? "bg-amber-500/10 border-amber-500/30" : "bg-white/5 border-transparent"
                                    )}
                                >
                                    <div className={cn(
                                        "p-2 rounded-lg",
                                        i <= securityStep ? "text-amber-500" : "text-zinc-700"
                                    )}>
                                        <layer.icon className="w-5 h-5" />
                                    </div>
                                    <span className={cn(
                                        "text-[10px] font-black uppercase tracking-widest flex-1",
                                        i <= securityStep ? "text-white" : "text-zinc-700"
                                    )}>{layer.name}</span>
                                    {i < securityStep && <CheckCircle2 className="w-4 h-4 text-amber-500" />}
                                    {i === securityStep && <div className="w-4 h-4 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />}
                                </motion.div>
                            ))}
                        </div>
                    </GlassCard>
                </motion.div>
            )}

            {step === 'OTP' && (
                <motion.div
                    key="otp"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                >
                    <GlassCard className="p-8 border-amber-500/20 bg-black/40 relative">
                        {(serverMessage || testOtp) && (
                          <motion.div 
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            className="absolute -top-14 left-0 right-0 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 text-center overflow-hidden shadow-xl"
                          >
                            <p className="text-[9px] text-amber-500 font-black uppercase tracking-[0.2em] leading-tight">
                              {serverMessage}
                              {testOtp && <span className="block mt-1 text-white underline">Development Bypass Key: {testOtp}</span>}
                            </p>
                          </motion.div>
                        )}
                        <div className="text-center mb-10">
                            <h3 className="text-white font-black uppercase tracking-[0.2em] mb-2 text-xl italic">Neural Access Token</h3>
                            <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-[0.2em]">Sent to +91 ******{phoneNumber.slice(-4)}</p>
                        </div>

                        <form onSubmit={handleOtpSubmit} className="space-y-8">
                            <div className="space-y-4">
                                <div className="flex justify-between gap-3">
                                    {[...Array(6)].map((_, i) => (
                                        <input
                                            key={i}
                                            autoFocus={i === 0}
                                            type="text"
                                            maxLength={1}
                                            value={otp[i] || ''}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                if (/^\d*$/.test(val)) {
                                                    const newOtp = otp.split('');
                                                    newOtp[i] = val;
                                                    setOtp(newOtp.join('').slice(0, 6));
                                                    if (val && e.target.nextSibling) {
                                                        (e.target.nextSibling as HTMLInputElement).focus();
                                                    }
                                                }
                                            }}
                                            className="w-12 h-16 bg-black border-2 border-white/10 rounded-2xl text-center text-2xl font-black text-amber-500 focus:border-amber-500 focus:outline-none transition-all shadow-[0_0_15px_rgba(0,0,0,0.5)]"
                                        />
                                    ))}
                                </div>
                                <p className="text-center text-zinc-600 text-[10px] uppercase font-black tracking-widest animate-pulse">Waiting for network broadcast...</p>
                            </div>

                            {error && (
                                <div className="bg-red-500/10 border border-red-500/20 p-4 rounded-xl flex items-center justify-center gap-2">
                                    <AlertCircle className="w-4 h-4 text-red-500" />
                                    <p className="text-red-500 text-[10px] font-black uppercase tracking-widest">{error}</p>
                                </div>
                            )}

                            <Button type="submit" variant="gold" className="w-full h-16 text-sm uppercase tracking-[0.3em] font-black" disabled={loading}>
                                {loading ? "Finalizing Entry..." : "Unlock Archive"}
                            </Button>

                            <button
                                type="button"
                                onClick={() => setStep('PHONE')}
                                className="w-full text-zinc-600 text-[10px] uppercase font-black tracking-widest hover:text-white transition-colors"
                            >
                                Re-verify Identity
                            </button>
                        </form>
                    </GlassCard>
                </motion.div>
            )}
        </AnimatePresence>

        <button 
            onClick={() => navigate('/')} 
            className="w-full mt-8 flex items-center justify-center gap-2 text-zinc-600 hover:text-white transition-all group"
        >
            <ChevronRight className="w-4 h-4 rotate-180 group-hover:-translate-x-1 transition-transform" />
            <span className="text-[10px] uppercase font-black tracking-[0.3em]">Exit Protocol</span>
        </button>
      </motion.div>
    </div>
  );
};

const ActualLoginPage = () => {
  const { branchId } = useParams();
  const [searchParams] = React.useMemo(() => [new URLSearchParams(window.location.search)], []);
  const navigate = useNavigate();
  const { user, login } = useAuth();
  const [role, setRole] = useState<UserRole>((searchParams.get('role') as UserRole) || 'STUDENT');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const availableRoles = useMemo(() => {
    return ['STUDENT', 'TEACHER'];
  }, []);

  useEffect(() => {
    if (role === 'HEAD') setRole('STUDENT');
  }, []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      navigate('/dashboard');
    }
  }, [user, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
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
        setError(data.message || 'Login failed');
      }
    } catch (err: any) {
      console.error("Login Error:", err);
      setError('Connection failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#121214] flex flex-col items-center justify-center p-6 relative overflow-y-auto">
      <div className="absolute inset-0 bg-blue-500/5 blur-[120px] rounded-full translate-x-1/2 -translate-y-1/2" />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md relative z-10"
      >
        <div className="text-center mb-10">
          <button 
            onClick={() => navigate('/')} 
            className="inline-flex items-center gap-2 text-zinc-400 hover:text-white mb-6 p-2 rounded-full hover:bg-white/5 transition-all active:scale-95"
          >
            <ChevronRight className="w-4 h-4 rotate-180" />
            <span className="text-[10px] uppercase font-black tracking-widest">Back to Entry</span>
          </button>
          <div className="w-20 h-20 bg-[#1e1e22] border border-white/20 rounded-3xl mx-auto flex items-center justify-center shadow-2xl mb-4">
            <img src="/logo.svg" alt="Logo" className="w-12 h-12" referrerPolicy="no-referrer" />
          </div>
          <h2 className="text-xl font-black uppercase tracking-tight text-white">{branchId} Portal</h2>
        </div>

        <GlassCard className="p-6 border-white/10">
          <div className="flex bg-[#0a0a0a] rounded-full p-1.5 mb-8 border border-white/5">
            {availableRoles.map((r) => (
              <button
                key={r}
                onClick={() => setRole(r as UserRole)}
                className={cn(
                  "flex-1 py-2.5 rounded-full text-[10px] font-black uppercase transition-all tracking-wider",
                  role === r ? "bg-blue-500 text-white shadow-lg" : "text-zinc-500 hover:text-zinc-300"
                )}
              >
                {r}
              </button>
            ))}
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-black text-zinc-400 ml-4 tracking-[0.2em]">Authentication ID</label>
              <input 
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Ex: 24SVSN101"
                className="w-full h-14 bg-[#2a2a30] border border-white/20 rounded-[28px] px-8 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-all font-bold text-white placeholder:text-zinc-600"
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-black text-zinc-400 ml-4 tracking-[0.2em]">Security Key</label>
              <input 
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-14 bg-[#2a2a30] border border-white/20 rounded-[28px] px-8 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-all font-bold text-white placeholder:text-zinc-600"
                required
              />
            </div>
            {error && (
              <div className="flex items-center gap-2 justify-center bg-red-500/10 p-3 rounded-2xl border border-red-500/20">
                <AlertCircle className="w-4 h-4 text-red-400" />
                <p className="text-red-400 text-[10px] font-black uppercase tracking-widest leading-none">{error}</p>
              </div>
            )}
            <Button type="submit" variant="gold" className="w-full h-14 text-sm uppercase tracking-widest font-black" disabled={loading}>
              {loading ? "Verifying..." : "Enter Portal"}
            </Button>
          </form>
        </GlassCard>
      </motion.div>
    </div>
  );
};

// --- Dashboard ---

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, students, examConfigs, loading, isAuthReady, logout } = useAuth();
  const [currentBranch, setCurrentBranch] = useState<BranchType>((localStorage.getItem('branch') as BranchType) || 'Techno');
  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [activeTab, setActiveTab] = useState<'DASHBOARD' | 'STUDENTS' | 'CERTIFICATES' | 'REPORTS' | 'MANAGEMENT' | 'EXAM_CONFIG' | 'CERT_CONFIG'>('DASHBOARD');
  const [studentCert, setStudentCert] = useState<Student | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showExamConfig, setShowExamConfig] = useState(false);
  const [showCertConfig, setShowCertConfig] = useState(false);

  useEffect(() => {
    const handleViewCert = (e: any) => setStudentCert(e.detail);
    window.addEventListener('view-cert', handleViewCert);
    return () => window.removeEventListener('view-cert', handleViewCert);
  }, []);

  useEffect(() => {
    if (isAuthReady && !user) {
      navigate('/');
    }
    const storedBranch = localStorage.getItem('branch') as BranchType;
    if (storedBranch) setCurrentBranch(storedBranch);
  }, [isAuthReady, user, navigate]);

  const handleBranchChange = (newBranch: BranchType) => {
    setCurrentBranch(newBranch);
    localStorage.setItem('branch', newBranch);
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const branchStudents = useMemo(() => students.filter(s => s.branch === currentBranch), [students, currentBranch]);

  if (loading || !isAuthReady) return <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center text-white">Loading...</div>;
  if (!user) return null;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col md:flex-row relative overflow-x-hidden pb-16 md:pb-0">
      {/* Android Style Header */}
      <div className="md:hidden flex items-center justify-between p-4 bg-[#0a0a0a] sticky top-0 z-40 border-b border-white/5">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 flex items-center justify-center">
            <img src="/logo.svg" alt="Logo" className="w-full h-full" referrerPolicy="no-referrer" />
          </div>
          <h1 className="font-bold text-[10px] uppercase tracking-[0.2em] text-zinc-300">S.V.S.N Siddhartha</h1>
        </div>
        <div className="flex items-center gap-2">
          {user.role === 'HEAD' && (
            <button onClick={() => setShowProfileEdit(true)} className="p-2 hover:bg-white/10 rounded-full">
              <Settings className="w-5 h-5 text-zinc-400" />
            </button>
          )}
          <button onClick={handleLogout} className="p-2 hover:bg-red-500/10 rounded-full text-red-400">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Sidebar (Tablet/Desktop) */}
      <div className="hidden md:flex w-80 bg-[#121214] border-r border-white/10 p-8 flex-col shadow-2xl sticky top-0 h-screen overflow-y-auto">
        <div className="flex items-center gap-3 mb-12">
          <div className="w-12 h-12 flex items-center justify-center">
            <img src="/logo.svg" alt="Logo" className="w-full h-full" referrerPolicy="no-referrer" />
          </div>
          <div className="flex-1">
            <h1 className="font-black text-xs uppercase tracking-tighter leading-none mb-1 text-white">S.V.S.N SIDDHARTHA INSTITUTION</h1>
            {user.role === 'STUDENT' ? (
              <p className="text-[10px] text-zinc-400 uppercase tracking-[0.2em] font-bold">{currentBranch}</p>
            ) : (
              <select 
                value={currentBranch}
                onChange={(e) => handleBranchChange(e.target.value as BranchType)}
                className="bg-transparent text-[10px] text-amber-400 uppercase tracking-[0.2em] font-black focus:outline-none cursor-pointer"
              >
                {BRANCHES.map(b => <option key={b.id} value={b.id} className="bg-[#121214]">{b.name}</option>)}
              </select>
            )}
          </div>
        </div>

        <nav className="flex-1 space-y-2">
          <button 
            onClick={() => { setActiveTab('DASHBOARD'); setIsMobileMenuOpen(false); }}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold transition-all text-sm",
              activeTab === 'DASHBOARD' ? "bg-amber-500/10 text-amber-400" : "text-zinc-400 hover:text-white hover:bg-white/5"
            )}
          >
            <School className="w-5 h-5" /> Dashboard
          </button>
          {user.role !== 'STUDENT' && (
            <button 
              onClick={() => { setActiveTab('STUDENTS'); setIsMobileMenuOpen(false); }}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold transition-all text-sm",
                activeTab === 'STUDENTS' ? "bg-amber-500/10 text-amber-400" : "text-zinc-400 hover:text-white hover:bg-white/5"
              )}
            >
              <Users className="w-5 h-5" /> Students
            </button>
          )}
          <button 
            onClick={() => { setActiveTab('CERTIFICATES'); setIsMobileMenuOpen(false); }}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold transition-all text-sm",
              activeTab === 'CERTIFICATES' ? "bg-amber-500/10 text-amber-400" : "text-zinc-400 hover:text-white hover:bg-white/5"
            )}
          >
            <Award className="w-5 h-5" /> Certificates
          </button>
          {user.role !== 'STUDENT' && (
            <button 
              onClick={() => { setShowExamConfig(true); setIsMobileMenuOpen(false); }}
              className="w-full flex items-center gap-3 px-4 py-3 text-zinc-400 hover:text-white hover:bg-white/5 rounded-2xl font-bold transition-all text-sm"
            >
              <Settings className="w-5 h-5" /> Exam Settings
            </button>
          )}
          {user.role === 'HEAD' && (
            <button 
              onClick={() => { setShowCertConfig(true); setIsMobileMenuOpen(false); }}
              className="w-full flex items-center gap-3 px-4 py-3 text-zinc-400 hover:text-white hover:bg-white/5 rounded-2xl font-bold transition-all text-sm"
            >
              <Award className="w-5 h-5" /> Certificate Settings
            </button>
          )}
        </nav>

        <div className="pt-6 border-t border-white/10">
          <div className="flex items-center gap-3 mb-6 px-2">
            <div className="w-10 h-10 rounded-full bg-blue-900 flex items-center justify-center border border-white/20">
              <UserCircle className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-sm truncate text-white">{user.name}</p>
              <p className="text-[10px] text-zinc-400 uppercase font-bold tracking-widest">{user.role}</p>
            </div>
            {user.role === 'HEAD' && (
              <button onClick={() => setShowProfileEdit(true)} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                <Settings className="w-4 h-4 text-zinc-500" />
              </button>
            )}
          </div>
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-4 py-3 text-red-400 hover:bg-red-500/10 rounded-2xl font-bold transition-all text-sm">
            <LogOut className="w-5 h-5" /> Logout
          </button>
        </div>
      </div>

      {/* Bottom Navigation (Modern Android Layout) */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-[#121214]/90 backdrop-blur-xl border-t border-white/10 py-1 px-4 flex justify-around items-center z-50 shadow-[0_-10px_30px_rgba(0,0,0,0.5)]">
        <button 
          onClick={() => setActiveTab('DASHBOARD')}
          className={cn(
            "flex flex-col items-center gap-1 p-2 rounded-2xl transition-all duration-300",
            activeTab === 'DASHBOARD' ? "text-amber-400" : "text-zinc-500"
          )}
        >
          <div className={cn("px-5 py-1 rounded-full transition-all", activeTab === 'DASHBOARD' ? "bg-amber-500/10" : "")}>
            <School className="w-6 h-6" />
          </div>
          <span className={cn("text-[10px] font-black uppercase tracking-wider", activeTab === 'DASHBOARD' ? "text-amber-400" : "text-zinc-500")}>Home</span>
        </button>
        {user.role !== 'STUDENT' && (
          <button 
            onClick={() => setActiveTab('STUDENTS')}
            className={cn(
              "flex flex-col items-center gap-1 p-2 rounded-2xl transition-all duration-300",
              activeTab === 'STUDENTS' ? "text-amber-400" : "text-zinc-500"
            )}
          >
            <div className={cn("px-5 py-1 rounded-full transition-all", activeTab === 'STUDENTS' ? "bg-amber-500/10" : "")}>
              <Users className="w-6 h-6" />
            </div>
            <span className={cn("text-[10px] font-black uppercase tracking-wider", activeTab === 'STUDENTS' ? "text-amber-400" : "text-zinc-500")}>Users</span>
          </button>
        )}
        <button 
          onClick={() => setActiveTab('CERTIFICATES')}
          className={cn(
            "flex flex-col items-center gap-1 p-2 rounded-2xl transition-all duration-300",
            activeTab === 'CERTIFICATES' ? "text-amber-400" : "text-zinc-500"
          )}
        >
          <div className={cn("px-5 py-1 rounded-full transition-all", activeTab === 'CERTIFICATES' ? "bg-amber-500/10" : "")}>
            <Award className="w-6 h-6" />
          </div>
          <span className={cn("text-[10px] font-black uppercase tracking-wider", activeTab === 'CERTIFICATES' ? "text-amber-400" : "text-zinc-500")}>Certs</span>
        </button>
        {user.role !== 'STUDENT' && (
          <button 
            onClick={() => setShowExamConfig(true)}
            className="flex flex-col items-center gap-1 p-2 text-zinc-500"
          >
            <div className="px-5 py-1 rounded-full">
              <Settings className="w-6 h-6" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider">Settings</span>
          </button>
        )}
      </div>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-8 lg:p-12 overflow-y-auto w-full min-h-0">
        <header className="flex flex-col md:flex-row md:items-center justify-between mb-10 gap-4">
          <div>
            <h2 className="text-2xl md:text-3xl font-black text-white">Welcome back, {user.name.split(' ')[0]}!</h2>
            <p className="text-zinc-400 text-sm font-medium">Monitoring {currentBranch} activities with high precision.</p>
          </div>
          <div className="flex gap-4 items-center">
            {user.role === 'HEAD' && (
              <div className="relative group">
                <select 
                  value={currentBranch}
                  onChange={(e) => {
                    const b = e.target.value as BranchType;
                    setCurrentBranch(b);
                    localStorage.setItem('branch', b);
                  }}
                  className="bg-amber-500/10 border border-amber-500/30 rounded-2xl px-6 py-2 text-xs font-black uppercase tracking-widest text-amber-500 focus:outline-none cursor-pointer appearance-none hover:bg-amber-500/20 transition-all shadow-[0_0_15px_rgba(245,158,11,0.1)]"
                >
                  {BRANCHES.map(b => (
                    <option key={b.id} value={b.id} className="bg-[#121214]">{b.name}</option>
                  ))}
                </select>
                <Globe className="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 text-amber-500 pointer-events-none" />
              </div>
            )}
            <div className="bg-[#1e1e22] border border-white/10 rounded-2xl px-4 py-2 flex items-center gap-3 w-fit shadow-lg px-6">
              <div className="w-2.5 h-2.5 bg-green-500 rounded-full animate-pulse shadow-[0_0_10px_rgba(34,197,94,0.5)]" />
              <span className="text-[10px] font-black uppercase tracking-widest text-zinc-300">Live Secure</span>
            </div>
          </div>
        </header>

        {user.role === 'STUDENT' ? (
          activeTab === 'CERTIFICATES' ? (
            <div className="flex flex-col items-center justify-center h-[60vh] space-y-6">
              <div className="w-24 h-24 bg-amber-500/10 rounded-full flex items-center justify-center border border-amber-500/20">
                <Award className="w-12 h-12 text-amber-500" />
              </div>
              <div className="text-center">
                <h3 className="text-2xl font-black mb-2 text-white uppercase tracking-tight">Your Academic Certificate</h3>
                <p className="text-zinc-400 mb-8 font-medium">Verify and export your official achievement credentials.</p>
                <Button variant="gold" className="px-12 py-4 h-14" onClick={() => { 
                  const student = user as any;
                  const event = new CustomEvent('view-cert', { detail: student });
                  window.dispatchEvent(event);
                }}>
                  <Award className="w-5 h-5 mr-3" /> Get Certificate
                </Button>
              </div>
            </div>
          ) : (
            <StudentView student={user as any} examConfigs={examConfigs} />
          )
        ) : (
          activeTab === 'DASHBOARD' ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <GlassCard className="p-8 border-white/10">
                <p className="text-zinc-400 text-[10px] uppercase font-black tracking-widest mb-1">Total Students</p>
                <h3 className="text-4xl font-black text-white">{branchStudents.length}</h3>
              </GlassCard>
              <GlassCard className="p-8 border-amber-500/20">
                <p className="text-amber-500/60 text-[10px] uppercase font-black tracking-widest mb-1">Active Branch</p>
                <h3 className="text-4xl font-black text-amber-500 uppercase">{currentBranch}</h3>
              </GlassCard>
              <GlassCard className="p-8 border-white/10">
                <p className="text-zinc-400 text-[10px] uppercase font-black tracking-widest mb-1">Access Tier</p>
                <h3 className="text-4xl font-black text-white uppercase tracking-tighter">{user.role}</h3>
              </GlassCard>
            </div>
          ) : activeTab === 'STUDENTS' ? (
            <ManagementView user={user} students={students} branch={currentBranch} examConfigs={examConfigs} />
          ) : (
            <CertificatesStaffView students={students} branch={currentBranch} examConfigs={examConfigs} />
          )
        )}
      </main>

      {/* Profile Edit Modal */}
      <AnimatePresence>
        {showProfileEdit && (
          <ProfileEditModal onClose={() => setShowProfileEdit(false)} />
        )}
        {showExamConfig && (
          <ExamConfigModal 
            configs={examConfigs} 
            onClose={() => setShowExamConfig(false)} 
          />
        )}
        {showCertConfig && (
          <CertificateConfigModal 
            onClose={() => setShowCertConfig(false)} 
          />
        )}
        {studentCert && (
          <CertificateModal 
            student={studentCert} 
            examConfigs={examConfigs}
            onClose={() => setStudentCert(null)} 
          />
        )}
      </AnimatePresence>
    </div>
  );
};

const StudentView = React.memo(({ student, examConfigs }: { student: Student, examConfigs: Record<string, number> }) => {
  const [selectedExam, setSelectedExam] = useState('FA1');
  const [showCert, setShowCert] = useState(false);

  const examMarks = useMemo(() => student.marks?.[selectedExam] || {}, [student.marks, selectedExam]);
  const subjects = useMemo(() => BRANCH_SUBJECTS[student.branch] || [], [student.branch]);
  const totalMarks = useMemo(() => (Object.values(examMarks) as number[]).reduce((a: number, b: number) => a + b, 0), [examMarks]);
  const maxMarksPerSubject = examConfigs[selectedExam] || 100;
  const totalPossible = subjects.length * maxMarksPerSubject;
  const percentage = totalPossible > 0 ? (totalMarks / totalPossible) * 100 : 0;

  const trendData = useMemo(() => {
    return EXAMS.map(exam => {
      const marks = student.marks?.[exam] || {};
      const total = Object.values(marks).reduce((a: any, b: any) => a + (typeof b === 'number' ? b : 0), 0);
      const possible = subjects.length * (examConfigs[exam] || 100);
      return {
        name: exam,
        percentage: possible > 0 ? parseFloat(((total / possible) * 100).toFixed(1)) : 0,
        total: total
      };
    });
  }, [student.marks, subjects, examConfigs]);

  const subjectTrendData = useMemo(() => {
    return subjects.map(sub => {
      const data: any = { name: sub };
      EXAMS.forEach(exam => {
        data[exam] = student.marks?.[exam]?.[sub] || 0;
      });
      return data;
    });
  }, [student.marks, subjects]);

  const hasTrendData = useMemo(() => trendData.some(d => d.total > 0), [trendData]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-4 items-center justify-between">
        <div className="flex gap-4">
          <div className="relative">
            <select 
              value={selectedExam} 
              onChange={(e) => setSelectedExam(e.target.value)}
              className="bg-white/10 border border-white/20 rounded-xl pl-4 pr-10 py-2 text-sm font-bold focus:outline-none text-white cursor-pointer appearance-none hover:bg-white/15 transition-colors shadow-lg"
            >
              {EXAMS.map(e => <option key={e} value={e} className="bg-[#111]">{e}</option>)}
            </select>
            <BookOpen className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-amber-500 pointer-events-none" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <GlassCard className="p-6">
          <p className="text-white/40 text-xs uppercase font-bold mb-1">Class & Section</p>
          <h3 className="text-2xl font-bold">{student.class} - {student.section}</h3>
        </GlassCard>
        <GlassCard className="p-6">
          <p className="text-white/40 text-xs uppercase font-bold mb-1">{selectedExam} Percentage</p>
          <h3 className="text-2xl font-bold text-amber-500">
            {percentage.toFixed(1)}%
          </h3>
        </GlassCard>
        <GlassCard className="p-6">
          <p className="text-white/40 text-xs uppercase font-bold mb-1">Status</p>
          <h3 className="text-2xl font-bold text-green-500">{percentage >= 35 ? 'Promoted' : 'Needs Improvement'}</h3>
        </GlassCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <GlassCard className="p-6 h-[400px] flex flex-col">
          <div className="flex items-center justify-between mb-6">
             <div>
               <h3 className="text-lg font-bold flex items-center gap-2">
                 <TrendingUp className="w-5 h-5 text-blue-500" /> Overall Performance Trend
               </h3>
               <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-black">Percentage across all examinations</p>
             </div>
          </div>
          <div className="flex-1 min-h-0 w-full relative">
            {!hasTrendData && (
              <div className="absolute inset-0 flex items-center justify-center z-10 bg-black/20 rounded-xl">
                <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest">No data available yet</p>
              </div>
            )}
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData}>
                <defs>
                  <linearGradient id="colorPerc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                <XAxis 
                  dataKey="name" 
                  stroke="#ffffff40" 
                  fontSize={10} 
                  fontWeight="bold"
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis 
                  stroke="#ffffff40" 
                  fontSize={10} 
                  fontWeight="bold"
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(val) => `${val}%`}
                  domain={[0, 100]}
                />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1e1e22', border: '1px solid #ffffff20', borderRadius: '12px' }}
                  itemStyle={{ color: '#fff', fontSize: '10px', fontWeight: 'bold' }}
                />
                <Area 
                  type="monotone" 
                  dataKey="percentage" 
                  stroke="#3b82f6" 
                  strokeWidth={3}
                  fillOpacity={1} 
                  fill="url(#colorPerc)" 
                  animationDuration={2000}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard className="p-6 h-[400px] flex flex-col">
          <div className="flex items-center justify-between mb-6">
             <div>
               <h3 className="text-lg font-bold flex items-center gap-2">
                 <BarChart3 className="w-5 h-5 text-amber-500" /> Subject-wise Analytics
               </h3>
               <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-black">Marks distribution across exams</p>
             </div>
          </div>
          <div className="flex-1 min-h-0 w-full overflow-x-auto custom-scrollbar">
            <div className="min-w-[500px] h-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectTrendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                  <XAxis 
                    dataKey="name" 
                    stroke="#ffffff40" 
                    fontSize={10} 
                    fontWeight="bold"
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis 
                    stroke="#ffffff40" 
                    fontSize={10} 
                    fontWeight="bold"
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1e1e22', border: '1px solid #ffffff20', borderRadius: '12px' }}
                    cursor={{ fill: '#ffffff05' }}
                  />
                  <Legend iconType="circle" />
                  <Bar dataKey="FA1" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="SA1" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </GlassCard>
      </div>

      <GlassCard className="p-8">
        <div className="flex items-center justify-between mb-8">
          <h3 className="text-xl font-bold flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-amber-500" /> {selectedExam} Performance
          </h3>
          <div className="flex items-center gap-4">
            <div className="text-xs font-bold text-white/40 uppercase tracking-widest">
              Max Marks: {maxMarksPerSubject}
            </div>
            <Button variant="gold" onClick={() => { setShowCert(true); confetti(); }}>
              <Award className="w-4 h-4 mr-2" /> View AI Certificate
            </Button>
          </div>
        </div>

        <div className="space-y-4">
          {subjects.map((subject) => {
            const mark = examMarks[subject] || 0;
            const subPercentage = (mark / maxMarksPerSubject) * 100;
            return (
              <div key={subject} className="flex items-center gap-6">
                <div className="w-32 text-sm font-medium text-white/70">{subject}</div>
                <div className="flex-1 h-2 bg-white/5 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${subPercentage}%` }}
                    className="h-full bg-gradient-to-r from-blue-900 to-amber-500"
                  />
                </div>
                <div className="w-20 text-right font-bold">{mark} / {maxMarksPerSubject}</div>
              </div>
            );
          })}
        </div>
      </GlassCard>

      <AnimatePresence>
        {showCert && <CertificateModal student={student} examId={selectedExam} examConfigs={examConfigs} onClose={() => setShowCert(false)} />}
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
    <div className="space-y-8">
      <div className="flex flex-wrap gap-4 items-center justify-between">
        <div className="flex flex-wrap gap-4 items-center">
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 group-focus-within:text-amber-500 transition-colors" />
            <input 
              type="text"
              placeholder="Search by name or username..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-[#1e1e22] border border-white/20 rounded-xl pl-10 pr-4 py-2 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500/50 text-white w-64 hover:bg-zinc-800 transition-all shadow-lg"
            />
          </div>
          <div className="h-8 w-px bg-white/10 hidden md:block mx-2" />
          <div className="relative">
            <select 
              value={selectedClass} 
              onChange={(e) => setSelectedClass(e.target.value)}
              className="bg-[#1e1e22] border border-white/20 rounded-xl pl-4 pr-10 py-2 text-sm font-bold focus:outline-none text-white cursor-pointer appearance-none hover:bg-zinc-800 transition-colors shadow-lg"
            >
              {grades.map(c => <option key={c} value={c} className="bg-[#1e1e22]">{c}</option>)}
            </select>
            <Filter className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-amber-500 pointer-events-none" />
          </div>
          <div className="relative">
            <select 
              value={selectedSection} 
              onChange={(e) => setSelectedSection(e.target.value)}
              className="bg-[#1e1e22] border border-white/20 rounded-xl pl-4 pr-10 py-2 text-sm font-bold focus:outline-none text-white cursor-pointer appearance-none hover:bg-zinc-800 transition-colors shadow-lg"
            >
              {SECTIONS.map(s => <option key={s} value={s} className="bg-[#1e1e22]">{s}</option>)}
            </select>
            <ChevronRight className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-amber-500 pointer-events-none rotate-90" />
          </div>
          <div className="relative">
            <select 
              value={selectedExam} 
              onChange={(e) => setSelectedExam(e.target.value)}
              className="bg-[#1e1e22] border border-white/20 rounded-xl pl-4 pr-10 py-2 text-sm font-bold focus:outline-none text-white cursor-pointer appearance-none hover:bg-zinc-800 transition-colors shadow-lg"
            >
              {EXAMS.map(e => <option key={e} value={e} className="bg-[#1e1e22]">{e}</option>)}
            </select>
            <BookOpen className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-amber-500 pointer-events-none" />
          </div>
        </div>
        {(user.role === 'HEAD' || user.role === 'TEACHER') && (
          <Button variant="gold" onClick={() => setShowAddModal(true)} className="h-11">
            <Plus className="w-4 h-4 mr-2" /> Add New Student
          </Button>
        )}
      </div>

      <GlassCard>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-white/10">
                <th className="px-6 py-4 text-xs font-black text-zinc-400 uppercase tracking-widest">Student Name</th>
                <th className="px-6 py-4 text-xs font-black text-zinc-400 uppercase tracking-widest">Credentials</th>
                <th className="px-6 py-4 text-xs font-black text-zinc-400 uppercase tracking-widest">{selectedExam} Performance</th>
                <th className="px-6 py-4 text-xs font-black text-zinc-400 uppercase tracking-widest text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredStudents.map((s) => {
                const examMarks = s.marks?.[selectedExam] || {};
                const subjects = BRANCH_SUBJECTS[s.branch] || [];
                const totalMarks: number = (Object.values(examMarks) as number[]).reduce((a: number, b: number) => a + b, 0);
                const totalPossible: number = subjects.length * maxMarks;
                const percentage: number = totalPossible > 0 ? (totalMarks / totalPossible) * 100 : 0;
                
                return (
                  <tr key={s.id} className="hover:bg-white/5 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-blue-900 flex items-center justify-center text-white font-black text-xs border border-white/10">
                          {s.name.charAt(0)}
                        </div>
                        <span className="font-bold text-white">{s.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[9px] text-zinc-500 font-black uppercase w-4">ID</span>
                          <span className="text-xs font-mono text-white bg-zinc-800 px-2 py-1 rounded border border-white/5">{s.username}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[9px] text-amber-500/60 font-black uppercase w-4">PW</span>
                          <span className="text-xs font-mono text-amber-400 bg-amber-500/10 px-2 py-1 rounded border border-amber-500/20">{s.passwordPlain}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex-1 h-2 w-24 bg-white/5 rounded-full overflow-hidden border border-white/5">
                          <div className="h-full bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.5)]" style={{ width: `${percentage}%` }} />
                        </div>
                        <span className="text-xs font-black text-white">{percentage.toFixed(0)}%</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => setEditingStudent(s)} className="p-2 hover:bg-amber-500/20 text-amber-500 rounded-lg transition-colors">
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {(user.role === 'HEAD' || user.role === 'TEACHER') && (
                          <button onClick={() => setStudentToDelete(s.id)} className="p-2 hover:bg-red-500/20 text-red-500 rounded-lg transition-colors">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredStudents.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-zinc-500 italic font-medium">No students found for this filter criteria</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>

      <AnimatePresence>
        {editingStudent && (
          <MarksEditModal 
            student={editingStudent} 
            examConfigs={examConfigs}
            onClose={() => setEditingStudent(null)} 
          />
        )}
        {showAddModal && (
          <AddStudentModal 
            initialBranch={branch}
            onClose={() => setShowAddModal(false)} 
          />
        )}
        {studentToDelete && (
          <Modal title="Confirm Deletion" onClose={() => setStudentToDelete(null)}>
            <div className="text-center space-y-6">
              <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto">
                <AlertCircle className="w-8 h-8 text-red-500" />
              </div>
              <p className="text-white/70">Are you sure you want to delete this student? This action cannot be undone.</p>
              <div className="flex gap-4">
                <Button variant="outline" className="flex-1" onClick={() => setStudentToDelete(null)}>Cancel</Button>
                <Button variant="danger" className="flex-1" onClick={handleDelete}>Delete Student</Button>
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
    <div className="space-y-8">
      <div className="flex flex-wrap gap-4">
        <div className="relative">
          <select 
            value={selectedClass} 
            onChange={(e) => setSelectedClass(e.target.value)}
            className="bg-white/10 border border-white/20 rounded-xl pl-4 pr-10 py-2 text-sm font-bold focus:outline-none text-white cursor-pointer appearance-none hover:bg-white/15 transition-colors shadow-lg"
          >
            {grades.map(c => <option key={c} value={c} className="bg-[#111]">{c}</option>)}
          </select>
          <Filter className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-amber-500 pointer-events-none" />
        </div>
        <div className="relative">
          <select 
            value={selectedSection} 
            onChange={(e) => setSelectedSection(e.target.value)}
            className="bg-white/10 border border-white/20 rounded-xl pl-4 pr-10 py-2 text-sm font-bold focus:outline-none text-white cursor-pointer appearance-none hover:bg-white/15 transition-colors shadow-lg"
          >
            {SECTIONS.map(s => <option key={s} value={s} className="bg-[#111]">{s}</option>)}
          </select>
          <ChevronRight className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-amber-500 pointer-events-none rotate-90" />
        </div>
        <div className="relative">
          <select 
            value={selectedExam} 
            onChange={(e) => setSelectedExam(e.target.value)}
            className="bg-white/10 border border-white/20 rounded-xl pl-4 pr-10 py-2 text-sm font-bold focus:outline-none text-white cursor-pointer appearance-none hover:bg-white/15 transition-colors shadow-lg"
          >
            {EXAMS.map(e => <option key={e} value={e} className="bg-[#111]">{e}</option>)}
          </select>
          <BookOpen className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-amber-500 pointer-events-none" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredStudents.map(s => (
          <GlassCard key={s.id} className="p-6 flex flex-col items-center text-center group">
            <div className="w-16 h-16 rounded-full bg-amber-500/10 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Award className="w-8 h-8 text-amber-500" />
            </div>
            <h3 className="font-bold mb-1">{s.name}</h3>
            <p className="text-xs text-white/40 mb-6">{s.class} - {s.section}</p>
            <Button variant="outline" className="w-full" onClick={() => { setViewingCert(s); confetti(); }}>
              View {selectedExam} Certificate
            </Button>
          </GlassCard>
        ))}
        {filteredStudents.length === 0 && (
          <div className="col-span-full py-12 text-center text-white/20 italic">No students found in this section</div>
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
  <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="absolute inset-0 bg-black/70 backdrop-blur-sm"
    />
    <motion.div 
      initial={{ opacity: 0, scale: 0.9, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9, y: 20 }}
      className="w-full max-w-lg bg-[#1e1e22] border border-white/20 rounded-[32px] shadow-2xl overflow-hidden relative z-10"
    >
      <div className="p-6 border-b border-white/10 flex items-center justify-between">
        <h3 className="text-xl font-black text-white uppercase tracking-tight">{title}</h3>
        <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors">
          <X className="w-5 h-5 text-zinc-400" />
        </button>
      </div>
      <div className="p-8">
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
          <label className="text-xs font-bold text-white/40 uppercase">Subject Marks (Max {maxMarks})</label>
          {subjects.map((subject) => (
            <div key={subject} className="flex items-center gap-4 p-3 bg-white/5 rounded-xl border border-white/5">
              <div className="flex-1 text-sm font-medium text-white/70">{subject}</div>
              <input 
                type="number" 
                value={marks[subject] || 0}
                min="0"
                max={maxMarks}
                onChange={(e) => setMarks({ ...marks, [subject]: Math.min(maxMarks, Math.max(0, parseInt(e.target.value) || 0)) })}
                className="w-20 bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-center font-bold focus:outline-none focus:ring-2 focus:ring-amber-500/50"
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
        <p className="text-sm text-white/40">Set the maximum marks for each examination type. This will be visible to students.</p>
        <div className="grid grid-cols-2 gap-4">
          {EXAMS.map(exam => (
            <div key={exam} className="space-y-2">
              <label className="text-xs font-bold text-white/40 uppercase">{exam} Max Marks</label>
              <input 
                type="number" 
                value={localConfigs[exam] || 100}
                onChange={(e) => setLocalConfigs({ ...localConfigs, [exam]: parseInt(e.target.value) || 0 })}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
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
                <h1 className="text-2xl md:text-4xl font-black tracking-tighter text-blue-900">S.V.S.N SIDDHARTHA INSTITUTIONS</h1>
                <p className="text-amber-600 font-bold tracking-[0.3em] text-sm uppercase mt-1">{student.branch} BRANCH</p>
              </div>
            </div>

            <div className="space-y-4">
              <h2 className="text-5xl md:text-7xl font-serif italic text-blue-900">Certificate of Achievement</h2>
              <p className="text-lg text-gray-500 max-w-lg mx-auto">This official document is proudly presented to</p>
            </div>

            <div className="py-8">
              <h3 className="text-4xl md:text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-900 to-amber-600 uppercase tracking-tight">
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
          <Route path="/login-head" element={<HeadLoginPage />} />
          <Route path="/login/:branchId" element={<ActualLoginPage />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
