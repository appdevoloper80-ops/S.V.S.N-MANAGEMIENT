const { useState, useEffect, useMemo, useCallback } = React;

// Direct Recharts extraction
const { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } = Recharts;

// --- Mock Database for CodePen Standalone Playgrounds ---
const BRANCHES = [
  { id: 'Techno', name: 'Techno Curriculum', desc: 'IIT-JEE foundation focus' },
  { id: 'Olympiad', name: 'Olympiad School', desc: 'National rankers & advanced research' },
  { id: 'Smart Kidz', name: 'Smart Kidz Primary', desc: 'Early activity-based learning' },
  { id: 'CBSE', name: 'CBSE Board School', desc: 'Central standard academics' }
];

const BRANCH_SUBJECTS = {
  'Techno': ['Telugu', 'Hindi', 'English', 'Maths', 'Science', 'Social', 'IIT Maths', 'IIT Physics', 'IIT Chemistry'],
  'Olympiad': ['Telugu', 'Hindi', 'English', 'Maths', 'Science', 'Social', 'Logical Reasoning', 'Advanced Science'],
  'Smart Kidz': ['Telugu', 'Hindi', 'English', 'Maths', 'Science', 'Social', 'GK', 'Computers'],
  'CBSE': ['Telugu', 'Hindi', 'English', 'Maths', 'Science', 'Social', 'Sanskrit']
};

const EXAMS = ["FA1", "FA2", "FA3", "FA4", "SA1", "SA2"];

const INITIAL_STUDENTS = [
  {
    id: "s1",
    username: "STUDENT001",
    passwordPlain: "student123",
    name: "Abhinav Kumar",
    role: "STUDENT",
    branch: "Techno",
    class: "10th",
    section: "A",
    marks: { 
      "FA1": { "Telugu": 45, "Hindi": 42, "English": 48, "Maths": 50, "Science": 48, "Social": 45, "IIT Maths": 49, "IIT Physics": 47, "IIT Chemistry": 46 },
      "SA1": { "Telugu": 88, "Hindi": 81, "English": 95, "Maths": 98, "Science": 90, "Social": 89, "IIT Maths": 97, "IIT Physics": 92, "IIT Chemistry": 94 }
    }
  },
  {
    id: "s2",
    username: "STUDENT002",
    passwordPlain: "student123",
    name: "Lakshmi Priya",
    role: "STUDENT",
    branch: "Techno",
    class: "10th",
    section: "A",
    marks: { 
      "FA1": { "Telugu": 48, "Hindi": 46, "English": 49, "Maths": 50, "Science": 49, "Social": 47, "IIT Maths": 50, "IIT Physics": 48, "IIT Chemistry": 49 }
    }
  },
  {
    id: "s3",
    username: "KID001",
    passwordPlain: "kid123",
    name: "Sai Charan",
    role: "STUDENT",
    branch: "Smart Kidz",
    class: "1st",
    section: "A",
    marks: { 
      "FA1": { "Telugu": 48, "Hindi": 45, "English": 49, "Maths": 50, "GK": 49, "Computers": 50 }
    }
  }
];

const EXAM_CONFIGS = {
  "FA1": 50,
  "FA2": 50,
  "FA3": 50,
  "FA4": 50,
  "SA1": 100,
  "SA2": 100
};

// --- Elegant GlassCard Component ---
const GlassCard = ({ children, className = "", onClick, hover = true }) => {
  const hasPadding = className.includes('p-') || className.includes('px-') || className.includes('py-');
  return (
    <div 
      onClick={onClick}
      className={`relative bg-white/[0.03] backdrop-blur-2xl border border-white/10 rounded-[2.5rem] shadow-[0_15px_30px_rgba(0,0,0,0.5)] inner-glow group/glass scanline overflow-hidden transition-all duration-300 ${onClick && hover ? 'hover:scale-[1.01] hover:bg-white/[0.05] cursor-pointer' : ''} ${!hasPadding ? 'p-6' : ''} ${className}`}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-white/[0.08] to-transparent pointer-events-none" />
      <div className="absolute -inset-full bg-gradient-to-tr from-transparent via-white/5 to-transparent rotate-45 translate-x-[-100%] group-hover/glass:translate-x-[100%] transition-transform duration-1000 ease-in-out" />
      <div className="relative z-10 h-full">
        {children}
      </div>
    </div>
  );
};

// --- Elegant Button Component ---
const Button = ({ children, className = "", variant = 'primary', onClick, ...props }) => {
  const variants = {
    primary: "bg-blue-600 hover:bg-blue-500 text-white shadow-[0_0_20px_-5px_rgba(37,99,235,0.4)]",
    gold: "bg-gold hover:bg-gold-light text-black font-black shadow-[0_0_20px_-5px_rgba(255,184,0,0.5)] uppercase tracking-[0.1em] text-xs",
    outline: "border border-white/20 text-white hover:bg-white/5 backdrop-blur-sm",
    danger: "bg-red-500 hover:bg-red-400 text-white shadow-[0_0_20px_-5px_rgba(239,68,68,0.4)]"
  };
  
  const goldColor = '#FFB800';
  const parsedVariantClass = variants[variant] || variants.primary;

  return (
    <button 
      onClick={onClick}
      className={`px-8 py-4 rounded-xl font-bold transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2 ${parsedVariantClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

// --- Main Application Entry Router Mock ---
function App() {
  // States
  const [view, setView] = useState('landing'); // 'landing', 'login', 'dashboard'
  const [branch, setBranch] = useState('Techno');
  const [user, setUser] = useState(null); // Currently logged-in profile
  const [students, setStudents] = useState(INITIAL_STUDENTS);
  const [activeTab, setActiveTab] = useState('DASHBOARD');
  const [selectedExam, setSelectedExam] = useState('FA1');
  const [selectedClass, setSelectedClass] = useState('10th');
  const [selectedSection, setSelectedSection] = useState('A');
  const [searchTerm, setSearchTerm] = useState('');
  const [showCertModal, setShowCertModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [tempMarks, setTempMarks] = useState({});
  const [activeSubTab, setActiveSubTab] = useState('HOME');
  const [selectedWeekDate, setSelectedWeekDate] = useState('2026-10-17');

  // Sync Lucide vectors on any view transitions or state shifts
  useEffect(() => {
    if (window.lucide) {
      try {
        window.lucide.createIcons();
      } catch (err) {
        console.error("Lucide rendering error: ", err);
      }
    }
  }, [view, activeTab, activeSubTab, user, showCertModal]);

  // Simple Auth simulation
  const handleLoginSubmit = (e) => {
    e.preventDefault();
    const usernameInput = e.target.username.value;
    const passwordInput = e.target.password.value;
    const roleInput = e.target.role.value;

    // Principals / Staff fast login simulation
    if (roleInput === 'HEAD' && usernameInput === 'admin') {
      const headUser = { id: 'head', name: 'Principal V. Madhavi', role: 'HEAD', branch: branch };
      setUser(headUser);
      setView('dashboard');
      setActiveTab('DASHBOARD');
      return;
    }

    if (roleInput === 'TEACHER' && usernameInput === 'teacher') {
      const teacherUser = { id: 'teacher', name: 'Senior Teacher', role: 'TEACHER', branch: branch };
      setUser(teacherUser);
      setView('dashboard');
      setActiveTab('DASHBOARD');
      return;
    }

    // Try to verify student password
    const sAccount = students.find(s => s.username === usernameInput && s.branch === branch);
    if (sAccount && passwordInput === sAccount.passwordPlain) {
      setUser(sAccount);
      setView('dashboard');
      setActiveTab('DASHBOARD');
    } else {
      alert('Access Credentials Rejected for ' + branch + ' Portal.');
    }
  };

  // Logging out
  const handleLogout = () => {
    setUser(null);
    setView('landing');
  };

  // Filtered branch students
  const branchStudents = useMemo(() => {
    return students.filter(s => s.branch === (user ? user.branch : branch));
  }, [students, user, branch]);

  // Metrics computation
  const WelcomeStats = useMemo(() => {
    const total = branchStudents.length;
    const highPerf = branchStudents.filter(s => {
      const allMarks = Object.values(s.marks || {}).flatMap(m => Object.values(m));
      const avg = allMarks.length > 0 ? allMarks.reduce((a, b) => a + b, 0) / allMarks.length : 0;
      return avg >= 40; // Simulated pass/high performance on FA1
    }).length;
    return { total, highPerf };
  }, [branchStudents]);

  // Currently selecting student's metrics
  const activeStudent = useMemo(() => {
    if (user && user.role === 'STUDENT') {
      return students.find(s => s.id === user.id) || user;
    }
    return null;
  }, [students, user]);

  // Trend data of marks for the active student chart
  const studentTrendData = useMemo(() => {
    if (!activeStudent) return [];
    const subjects = BRANCH_SUBJECTS[activeStudent.branch] || [];
    
    const data = EXAMS.map(exam => {
      const examMarks = activeStudent.marks?.[exam] || {};
      const total = Object.values(examMarks).reduce((a, b) => a + b, 0);
      const maxMarksPerSub = EXAM_CONFIGS[exam] || 100;
      const possible = subjects.length * maxMarksPerSub;
      const hasMarksValue = Object.keys(examMarks).length > 0;
      
      return {
        name: exam,
        percentage: possible > 0 ? parseFloat(((total / possible) * 100).toFixed(1)) : 0,
        hasMarks: hasMarksValue
      };
    });
    
    return data.filter(d => d.hasMarks);
  }, [activeStudent]);

  const hasTrendData = studentTrendData.length > 0;

  // Update student marks handler
  const openEditMarks = (s) => {
    setEditingStudent(s);
    const subjects = BRANCH_SUBJECTS[s.branch] || [];
    const currentExamMarks = s.marks[selectedExam] || {};
    const marksObj = {};
    subjects.forEach(sub => {
      marksObj[sub] = currentExamMarks[sub] || 0;
    });
    setTempMarks(marksObj);
  };

  const handleSaveMarks = () => {
    setStudents(prev => prev.map(s => {
      if (s.id === editingStudent.id) {
        return {
          ...s,
          marks: {
            ...s.marks,
            [selectedExam]: tempMarks
          }
        };
      }
      return s;
    }));
    setEditingStudent(null);
    alert("Exam scores successfully synchronized with central school database.");
  };

  return (
    <div className="relative min-h-screen bg-surface selection:bg-gold/30 selection:text-gold overflow-x-hidden">
      {/* Subtle Ambient Background Gradients */}
      <div className="absolute top-0 right-0 w-[50vw] h-[50vh] bg-gold/5 blur-[120px] pointer-events-none rounded-full" />
      <div className="absolute bottom-0 left-0 w-[50vw] h-[50vh] bg-hologram/5 blur-[120px] pointer-events-none rounded-full" />

      {/* Core Header Navigation */}
      <header className="border-b border-white/5 py-6 px-8 flex justify-between items-center relative z-20 bg-black/30 backdrop-blur-md">
        <div className="flex items-center gap-4 cursor-pointer" onClick={() => handleLogout()}>
          <div className="w-10 h-10 border border-gold/40 rounded-xl bg-gold/10 flex items-center justify-center">
            <span className="font-display font-black text-gold text-lg">S</span>
          </div>
          <div>
            <h1 className="font-display text-white font-black tracking-tight uppercase text-sm leading-none">SVSN Siddhartha</h1>
            <p className="text-gold uppercase text-[8px] tracking-[0.2em] font-black mt-1">Institutions Hub</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          <span className="text-[10px] uppercase font-black font-mono text-zinc-500 tracking-widest hidden sm:inline">Online Status // secure</span>
          <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_10px_#10b981]" />
        </div>
      </header>

      {/* LANDING SCREEN */}
      {view === 'landing' && (
        <div className="max-w-4xl mx-auto px-6 py-20 relative z-10">
          <div className="text-center space-y-6 mb-16">
            <div className="w-20 h-20 bg-[#121214] border border-gold/20 rounded-3xl flex items-center justify-center mx-auto shadow-xl">
              <i data-lucide="school" className="w-10 h-10 text-gold"></i>
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl md:text-4xl font-display font-black text-white uppercase tracking-tighter italic">
                S.V.S.N Siddhartha <span className="text-gold">Portal</span>
              </h2>
              <p className="text-zinc-400 text-xs uppercase tracking-[0.3em] font-black">Authorized Institutional Operations System</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {BRANCHES.map(b => (
              <GlassCard 
                key={b.id} 
                className="hover:border-gold/30 hover:bg-gold/[0.01]" 
                onClick={() => {
                  setBranch(b.id);
                  setView('login');
                }}
              >
                <div className="space-y-4">
                  <div className="w-12 h-12 bg-white/5 rounded-xl border border-white/10 flex items-center justify-center text-gold">
                    <i data-lucide="award" className="w-6 h-6"></i>
                  </div>
                  <div>
                    <h3 className="font-display font-black text-white text-lg uppercase">{b.name}</h3>
                    <p className="text-xs text-zinc-400 mt-1">{b.desc}</p>
                  </div>
                </div>
              </GlassCard>
            ))}
          </div>
        </div>
      )}

      {/* LOGIN SCREEN */}
      {view === 'login' && (
        <div className="max-w-md mx-auto px-6 py-20 relative z-10">
          <div className="text-center mb-10 space-y-4">
            <button 
              onClick={() => setView('landing')}
              className="px-4 py-2 bg-white/5 border border-white/10 text-zinc-400 hover:text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
            >
              &larr; Back to branches
            </button>
            <h3 className="text-2xl font-display font-black text-white uppercase">{branch} Portal Login</h3>
          </div>

          <GlassCard className="p-8 md:p-10 border-white/10 shadow-2xl">
            <form onSubmit={handleLoginSubmit} className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] uppercase font-black text-zinc-400 tracking-wider block">Institutional Role</label>
                <select name="role" className="w-full bg-black/60 border border-white/20 rounded-xl px-4 py-3.5 text-gold focus:outline-none text-xs font-black uppercase tracking-wider cursor-pointer">
                  <option value="STUDENT">Student</option>
                  <option value="TEACHER">Teacher Roster</option>
                  <option value="HEAD">Principal Block</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] uppercase font-black text-zinc-400 tracking-wider block">ID Username</label>
                <input 
                  type="text" 
                  name="username" 
                  required 
                  placeholder="e.g. STUDENT001 or admin" 
                  className="w-full bg-black/60 border border-white/20 rounded-xl px-4 py-3.5 text-white focus:outline-none text-xs placeholder-zinc-700" 
                />
              </div>

              <div className="space-y-2">
                <label className="text-[10px] uppercase font-black text-zinc-400 tracking-wider block">Authorization Code</label>
                <input 
                  type="password" 
                  name="password" 
                  required 
                  placeholder="e.g. student123 or master admin" 
                  className="w-full bg-black/60 border border-white/20 rounded-xl px-4 py-3.5 text-white focus:outline-none text-xs" 
                />
              </div>

              <Button type="submit" variant="gold" className="w-full text-center mt-4">
                Authenticate Account
              </Button>
            </form>
          </GlassCard>
        </div>
      )}

      {/* DASHBOARD VIEW */}
      {view === 'dashboard' && (
        <div className="max-w-7xl mx-auto px-6 py-12 relative z-10 pb-24">
          
          {/* Profile Card Header */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12 pb-8 border-b border-white/5">
            <div>
              <span className="text-[9px] uppercase font-black text-gold tracking-[0.3em] font-mono">// Active session block</span>
              <h2 className="text-xl sm:text-2xl font-display font-black text-white uppercase italic mt-1">{user.name}</h2>
              <p className="text-xs text-zinc-500 uppercase tracking-widest font-bold mt-1">Authorized role: {user.role} | {user.branch} branch</p>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline" className="px-6 py-3 rounded-lg text-xs font-black uppercase tracking-wider" onClick={() => handleLogout()}>
                Sign Out &larr;
              </Button>
            </div>
          </div>

          {/* Staff / Teacher Menus Tabs */}
          {(user.role === 'HEAD' || user.role === 'TEACHER') && (
            <div className="flex bg-black/30 backdrop-blur-xl border border-white/10 rounded-2xl p-1.5 mb-10 max-w-lg">
              <button 
                onClick={() => setActiveTab('DASHBOARD')}
                className={`flex-1 py-3 text-xs font-black uppercase tracking-widest rounded-xl transition-all ${activeTab === 'DASHBOARD' ? 'bg-gold text-black' : 'text-zinc-400 hover:text-white'}`}
              >
                Overview
              </button>
              <button 
                onClick={() => setActiveTab('STUDENTS')}
                className={`flex-1 py-3 text-xs font-black uppercase tracking-widest rounded-xl transition-all ${activeTab === 'STUDENTS' ? 'bg-gold text-black' : 'text-zinc-400 hover:text-white'}`}
              >
                Roster Grades
              </button>
            </div>
          )}

          {/* STAFF VIEW - DASHBOARD TAB */}
          {activeTab === 'DASHBOARD' && (user.role === 'HEAD' || user.role === 'TEACHER') && (
            <div className="space-y-12">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                <GlassCard className="p-8 border-t-2 border-t-blue-500/50">
                  <div className="space-y-4">
                    <p className="text-[10px] uppercase font-black text-zinc-400 tracking-wider">School Block Enrollment</p>
                    <h3 className="text-3xl sm:text-4xl font-display font-black text-white italic">{WelcomeStats.total}</h3>
                    <p className="text-xs text-zinc-500 uppercase font-black tracking-wider">Registered students on {user.branch} records</p>
                  </div>
                </GlassCard>

                <GlassCard className="p-8 border-t-2 border-t-gold">
                  <div className="space-y-4">
                    <p className="text-[10px] uppercase font-black text-zinc-400 tracking-wider">Active Evaluated Rankers</p>
                    <h3 className="text-3xl sm:text-4xl font-display font-black text-gold italic">{WelcomeStats.highPerf}</h3>
                    <p className="text-xs text-zinc-500 uppercase font-black tracking-wider">Students with performance entries</p>
                  </div>
                </GlassCard>

                <GlassCard className="p-8 border-t-2 border-t-emerald-500/50">
                  <div className="space-y-4">
                    <p className="text-[10px] uppercase font-black text-zinc-400 tracking-wider">Digital Infrastructure</p>
                    <h3 className="text-2xl font-display font-black text-emerald-400 uppercase italic">Active Node</h3>
                    <p className="text-xs text-zinc-500 uppercase font-black tracking-wider">Database synchronization running safely</p>
                  </div>
                </GlassCard>
              </div>

              <div className="space-y-4">
                <h3 className="text-xl font-display font-black text-white uppercase italic tracking-tight">Rapid Info Guide</h3>
                <p className="text-xs text-zinc-400 max-w-2xl leading-relaxed">Select "Roster Grades" above to update examination performance metrics (Telugu, Hindi, English, IIT Maths etc.) directly or generate dynamic Vault reports.</p>
              </div>
            </div>
          )}

          {/* STAFF VIEW - STUDENTS TAB */}
          {activeTab === 'STUDENTS' && (user.role === 'HEAD' || user.role === 'TEACHER') && (
            <div className="space-y-8">
              <div className="flex flex-wrap justify-between items-center gap-4 bg-black/40 p-4 border border-white/5 rounded-2xl">
                <div className="flex flex-wrap items-center gap-4">
                  <select 
                    value={selectedExam} 
                    onChange={(e) => setSelectedExam(e.target.value)}
                    className="bg-zinc-900 border border-white/10 rounded-lg px-4 py-2 text-gold text-xs font-black uppercase tracking-wider cursor-pointer"
                  >
                    {EXAMS.map(ex => <option key={ex} value={ex}>{ex} Term Configuration</option>)}
                  </select>
                </div>
              </div>

              <GlassCard className="p-0 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-white/[0.04] border-b border-white/10 text-zinc-400 font-black uppercase tracking-widest">
                        <th className="p-5">Student Roster Details</th>
                        <th className="p-5">Database Login Credential</th>
                        <th className="p-5">Term {selectedExam} Profile Status</th>
                        <th className="p-5 text-right">Academic Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {branchStudents.map(s => {
                        const scores = s.marks[selectedExam] || {};
                        const scoreCount = Object.keys(scores).length;
                        return (
                          <tr key={s.id} className="hover:bg-white/[0.01]">
                            <td className="p-5">
                              <p className="font-display font-black text-white uppercase text-sm tracking-tight truncate max-w-[150px] block" title={s.name}>{s.name}</p>
                              <p className="text-[10px] text-zinc-500 tracking-wider uppercase mt-0.5">Grade: {s.class} | SEC: {s.section}</p>
                            </td>
                            <td className="p-5">
                              <code className="bg-black/60 border border-white/10 rounded px-2 py-1 text-zinc-300 text-[10px] font-mono font-bold mr-2">{s.username}</code>
                              <code className="border border-gold/20 bg-gold/5 px-2 py-1 text-gold text-[10px] font-mono font-bold">{s.passwordPlain}</code>
                            </td>
                            <td className="p-5">
                              {scoreCount > 0 ? (
                                <span className="text-emerald-400 font-black uppercase tracking-wider text-[10px] bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
                                  Evaluated ({scoreCount} Marks Recorded)
                                </span>
                              ) : (
                                <span className="text-amber-400 font-black uppercase tracking-wider text-[10px] bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-full">
                                  No Marks Synchronized For {selectedExam}
                                </span>
                              )}
                            </td>
                            <td className="p-5 text-right">
                              <Button variant="outline" className="px-5 py-2 inline-flex items-center text-xs" onClick={() => openEditMarks(s)}>
                                Synchronize Term Marks
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </GlassCard>
            </div>
          )}

          {/* STUDENT SINGLE VIEW (Direct Student Login) */}
          {user.role === 'STUDENT' && (() => {
            const subjects = BRANCH_SUBJECTS[activeStudent.branch] || [];
            const marks = activeStudent.marks[selectedExam] || {};
            const maxMarksPerSubject = EXAM_CONFIGS[selectedExam] || 100;
            const totalMarks = Object.values(marks).reduce((a, b) => a + b, 0);
            const totalPossible = subjects.length * maxMarksPerSubject;
            const percentage = totalPossible > 0 ? (totalMarks / totalPossible) * 100 : 0;

            const subTabs = [
              { id: 'HOME', label: 'Home' },
              { id: 'ATTENDANCE', label: 'Attendance' },
              { id: 'MARKS', label: 'Marks' },
              { id: 'PROFILE', label: 'Profile' },
            ];

            const weekDays = [
              { dateStr: 'Oct 16', dayName: 'Oct', dayNum: '16', fullDate: '2026-10-16' },
              { dateStr: 'Mo 17', dayName: 'Mo', dayNum: '17', fullDate: '2026-10-17' },
              { dateStr: 'Tu 18', dayName: 'Tu', dayNum: '18', fullDate: '2026-10-18' },
              { dateStr: 'We 19', dayName: 'We', dayNum: '19', fullDate: '2026-10-19' },
              { dateStr: 'Th 20', dayName: 'Th', dayNum: '20', fullDate: '2026-10-20' },
              { dateStr: 'Fr 21', dayName: 'Fr', dayNum: '21', fullDate: '2026-10-21' },
              { dateStr: 'Sa 22', dayName: 'Sa', dayNum: '22', fullDate: '2026-10-22' },
            ];

            const historicalLogs = [
              { dateStr: 'Oct 21', status: 'PRESENT', label: 'Present' },
              { dateStr: 'Oct 19', status: 'ABSENT', label: 'Absent' },
              { dateStr: 'Oct 18', status: 'PRESENT', label: 'Present' },
              { dateStr: 'Oct 17', status: 'PRESENT', label: 'Present' },
              { dateStr: 'Oct 16', status: 'LATE', label: 'Late' },
              { dateStr: 'Oct 14', status: 'PRESENT', label: 'Present' },
              { dateStr: 'Oct 13', status: 'PRESENT', label: 'Present' },
              { dateStr: 'Oct 12', status: 'ABSENT', label: 'Absent' },
            ];

            return (
              <div className="space-y-8">
                {/* Dynamic Tab Bar matching top-level image navigation */}
                <div className="flex border-b border-white/5 overflow-x-auto gap-2 sm:gap-6 custom-scrollbar scrollbar-none">
                  {subTabs.map((tab) => {
                    const isActive = activeSubTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => {
                          setActiveSubTab(tab.id);
                          setTimeout(() => { if (window.lucide) window.lucide.createIcons(); }, 150);
                        }}
                        className={`px-4 sm:px-6 py-4 text-[11px] font-black uppercase tracking-widest transition-all border-b-2 relative whitespace-nowrap ${
                          isActive ? "text-emerald-400 border-emerald-500 font-extrabold" : "text-white/50 border-transparent hover:text-white"
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div>
                  {activeSubTab === 'HOME' && (
                    <div className="space-y-10">
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 bg-gradient-to-r from-blue-950/20 to-gold-950/10 border border-white/5 p-8 rounded-[2rem] shadow-inner relative overflow-hidden">
                        <div className="absolute inset-0 bg-gradient-to-r from-blue-500/5 via-transparent to-transparent pointer-events-none" />
                        <div>
                          <p className="text-[10px] text-gold font-black uppercase tracking-[0.3em] mb-1 italic">// Registered Session Profile</p>
                          <h2 className="text-3xl font-display font-black text-white uppercase italic tracking-tighter" title={activeStudent.name}>
                            Welcome Back, {activeStudent.name.split(' ')[0]}
                          </h2>
                          <p className="text-xs text-zinc-400 font-medium mt-1">Review your latest academic milestones, attendance history, and achievement vaults.</p>
                        </div>
                        <Button variant="gold" className="px-8 h-14 rounded-2xl shadow-gold-glow shrink-0 mt-2 sm:mt-0" onClick={() => setShowCertModal(true)}>
                          <i data-lucide="award" className="w-5 h-5 inline mr-1"></i> Download Certificate
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                        <GlassCard className="p-6 border-white/5 hover:border-blue-500/30">
                          <p className="text-white/40 text-[9px] uppercase font-black tracking-wider mb-4">Class Details</p>
                          <div className="flex items-baseline gap-2">
                            <h3 className="text-2xl sm:text-3xl font-display font-black text-white uppercase italic">{activeStudent.class}</h3>
                            <span className="text-blue-500 font-display font-black text-xl italic tracking-tighter">S-{activeStudent.section}</span>
                          </div>
                        </GlassCard>
                        
                        <GlassCard className="p-6 border-white/5 hover:border-gold/30">
                          <p className="text-white/40 text-[9px] uppercase font-black tracking-wider mb-4">Percentage</p>
                          <div className="flex items-baseline gap-2">
                            <h3 className="text-3xl sm:text-4xl font-display font-black text-gold italic">
                              {percentage.toFixed(1)}%
                            </h3>
                            <span className="text-gold/40 text-[10px] font-black uppercase">Overall</span>
                          </div>
                        </GlassCard>

                        <GlassCard className="p-6 border-white/5 hover:border-emerald-500/30">
                          <p className="text-white/40 text-[9px] uppercase font-black tracking-wider mb-4">Pass/Fail Status</p>
                          <div className="flex items-center gap-3">
                            <div className={`w-3 h-3 rounded-full animate-ping ${percentage >= 35 ? "bg-emerald-500" : "bg-red-500"}`} />
                            <h3 className={`text-xl sm:text-2xl font-display font-black uppercase italic ${percentage >= 35 ? "text-emerald-500" : "text-red-500"}`}>
                                {percentage >= 35 ? 'Passed' : 'Failed'}
                            </h3>
                          </div>
                        </GlassCard>
                      </div>

                      <div className="p-8 bg-gold/10 border border-gold/20 rounded-[2.5rem] flex items-center justify-center gap-4 shadow-inner max-w-xl mx-auto text-center">
                        <i data-lucide="award" className="w-8 h-8 text-gold animate-bounce"></i>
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
                        
                        <div className="flex items-center justify-between pb-6 border-b border-white/5 mb-6">
                          <div>
                            <h2 className="text-2xl font-display font-black text-white tracking-widest uppercase italic">
                              ATTENDANCE
                            </h2>
                            <p className="text-[11px] text-zinc-400 font-bold tracking-wider uppercase mt-1">
                              Fall Semester 2026 | {activeStudent.class} - S-{activeStudent.section}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 bg-black/60 rounded-xl p-2 border border-white/10 shrink-0">
                            <div className="p-1.5 text-emerald-500 cursor-pointer hover:text-emerald-400 transition-colors">
                              <i data-lucide="calendar" className="w-5 h-5"></i>
                            </div>
                            <div className="w-px h-5 bg-white/10" />
                            <div className="p-1.5 text-emerald-500 cursor-pointer hover:text-emerald-400 transition-colors">
                              <i data-lucide="bar-chart-3" className="w-5 h-5"></i>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-7 gap-1.5 sm:gap-3 bg-black/40 p-3 rounded-2xl border border-white/5 mb-8">
                          {weekDays.map((day) => {
                            const isSelected = selectedWeekDate === day.fullDate;
                            return (
                              <button
                                key={day.fullDate}
                                onClick={() => setSelectedWeekDate(day.fullDate)}
                                className={`flex flex-col items-center justify-center py-4 rounded-xl transition-all border outline-none ${
                                  isSelected 
                                    ? "bg-emerald-950/80 border-emerald-500 text-white shadow-[0_0_15px_rgba(16,185,129,0.3)] scale-[1.04]" 
                                    : "bg-transparent border-transparent text-zinc-500 hover:text-white"
                                }`}
                              >
                                <span className="text-[9px] font-black uppercase tracking-wider block opacity-70">{day.dayName}</span>
                                <span className={`text-sm font-black tracking-tight mt-1 ml-0.5 ${isSelected ? "text-emerald-400 font-bold" : "text-white/90"}`}>{day.dayNum}</span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="grid grid-cols-4 gap-2 bg-black/40 p-5 rounded-2xl border border-white/5 mb-8 text-center">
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

                        <div className="space-y-3">
                          <h3 className="text-xs font-black uppercase text-white/40 tracking-wider mb-4 flex items-center gap-2">
                            <i data-lucide="activity" className="w-4 h-4 text-emerald-500 animate-pulse"></i> Recent Attendance Record History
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
                                  
                                  <span className={`text-[11px] font-black uppercase font-display italic tracking-widest ${statusColor}`}>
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
                          className="bg-black/60 border border-gold/25 text-gold rounded-xl px-4 py-2 text-[10px] font-black uppercase tracking-wider focus:outline-none cursor-pointer"
                        >
                          {EXAMS.map(exam => <option key={exam} value={exam} className="bg-surface">{exam} Exam</option>)}
                        </select>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                        <GlassCard className="lg:col-span-2 p-6 flex flex-col justify-between border-white/5">
                          <div>
                            <h4 className="text-lg font-display font-black text-white uppercase italic tracking-tight mb-1">Academic Progress Trend</h4>
                            <p className="text-[10px] text-zinc-500 uppercase font-black tracking-wider mb-6">Visual tracking of terminal score percentages</p>
                          </div>

                          <div className="w-full h-[280px] relative">
                            {!hasTrendData ? (
                              <div className="absolute inset-0 flex flex-col items-center justify-center space-y-3">
                                <span className="text-[10px] uppercase font-black text-zinc-500 tracking-widest">No previous marks history on student record</span>
                              </div>
                            ) : (
                              <ResponsiveContainer width="99%" height="100%">
                                <AreaChart data={studentTrendData}>
                                  <defs>
                                    <linearGradient id="glowColor" x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="5%" stopColor="#FFB800" stopOpacity={0.4}/>
                                      <stop offset="95%" stopColor="#FFB800" stopOpacity={0}/>
                                    </linearGradient>
                                  </defs>
                                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                                  <XAxis dataKey="name" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: 700 }} axisLine={false} tickLine={false} />
                                  <YAxis domain={[0, 100]} tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: 700 }} axisLine={false} tickLine={false} />
                                  <Tooltip contentStyle={{ backgroundColor: '#0A0A0C', border: '1px solid rgba(255,255,255,0.1)' }} />
                                  <Area type="monotone" dataKey="percentage" stroke="#FFB800" strokeWidth={3} fill="url(#glowColor)" />
                                </AreaChart>
                              </ResponsiveContainer>
                            )}
                          </div>
                        </GlassCard>

                        <GlassCard className="p-6 border-white/5">
                          <h4 className="text-lg font-display font-black text-white uppercase italic tracking-tight mb-4">Subject Wise Records</h4>
                          <div className="space-y-4 max-h-[350px] overflow-y-auto pr-2">
                            {subjects.map(sub => {
                              const score = marks[sub] || 0;
                              const perc = (score / maxMarksPerSubject) * 100;
                              return (
                                <div key={sub} className="bg-white/[0.01] hover:bg-white/[0.03] border border-white/5 rounded-xl p-3 flex flex-col gap-1.5 transition-all">
                                  <div className="flex justify-between items-center text-[10px]">
                                    <span className="font-black text-zinc-400 uppercase tracking-widest truncate max-w-[120px] block" title={sub}>{sub}</span>
                                    <span className={`font-mono font-bold ${perc < 35 ? "text-red-500" : "text-gold"}`}>{score} / {maxMarksPerSubject}</span>
                                  </div>
                                  <div className="h-1.5 bg-black/40 rounded-full overflow-hidden">
                                    <div className={`h-full rounded-full transition-all duration-1000 ${perc < 35 ? "bg-red-500" : "bg-gradient-to-r from-gold to-transparent"}`} style={{ width: `${perc}%` }} />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </GlassCard>
                      </div>
                    </div>
                  )}

                  {activeSubTab === 'PROFILE' && (
                    <div className="max-w-2xl mx-auto space-y-8">
                      <GlassCard className="p-8 border-white/5 text-center relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-gold/10 blur-3xl pointer-events-none rounded-full" />
                        <div className="w-18 h-18 bg-gradient-to-br from-blue-500/10 to-gold/10 border border-white/10 rounded-[1.5rem] mx-auto flex items-center justify-center mb-6">
                          <i data-lucide="user" className="w-10 h-10 text-gold"></i>
                        </div>
                        <h3 className="text-2xl font-display font-black text-white uppercase italic truncate max-w-full" title={activeStudent.name}>{activeStudent.name}</h3>
                        <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-black mt-1">Roll ID: {activeStudent.id.slice(-8).toUpperCase()} | USERNAME: {activeStudent.username}</p>
                        <div className="w-32 h-1 bg-gold/20 mx-auto mt-4 rounded-full" />

                        <div className="grid grid-cols-2 gap-4 mt-10 text-left">
                          <div className="p-5 bg-white/[0.02] border border-white/5 rounded-2xl">
                            <span className="block text-[9px] uppercase font-black text-zinc-500 tracking-wider">Branch Enrolled</span>
                            <span className="text-white text-xs font-black uppercase inline-block mt-1">{activeStudent.branch} Branch</span>
                          </div>
                          <div className="p-5 bg-white/[0.02] border border-white/5 rounded-2xl">
                            <span className="block text-[9px] uppercase font-black text-zinc-500 tracking-wider">Class Grade Sec</span>
                            <span className="text-white text-xs font-black uppercase inline-block mt-1">Grade {activeStudent.class} (S-{activeStudent.section})</span>
                          </div>
                          <div className="p-5 bg-white/[0.02] border border-white/5 rounded-2xl col-span-2">
                            <span className="block text-[9px] uppercase font-black text-zinc-500 tracking-wider font-display">Unique Registration UID Key</span>
                            <code className="text-gold text-[10px] font-mono font-bold select-all inline-block mt-2">{activeStudent.id}</code>
                          </div>
                        </div>
                      </GlassCard>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* MARKS SYNCHRONIZATION EDIT MODAL */}
      {editingStudent && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-6 z-50">
          <div className="w-full max-w-lg bg-surface-raised border border-white/10 rounded-[3rem] p-8 inner-glow shadow-2xl relative">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h3 className="text-xl font-display font-black text-white uppercase tracking-tight">Sync Term Marks</h3>
                <p className="text-[9px] uppercase font-black text-gold tracking-widest mt-1">Student: {editingStudent.name} | Term: {selectedExam}</p>
              </div>
              <button className="text-zinc-500 hover:text-white font-bold" onClick={() => setEditingStudent(null)}>Close &times;</button>
            </div>

            <div className="space-y-4 max-h-[50vh] overflow-y-auto pr-2 my-6">
              {Object.keys(tempMarks).map(sub => (
                <div key={sub} className="flex justify-between items-center gap-4">
                  <span className="text-[10px] uppercase font-black text-zinc-400 tracking-widest flex-1 truncate" title={sub}>{sub}</span>
                  <input 
                    type="number" 
                    value={tempMarks[sub]} 
                    min="0"
                    max={EXAM_CONFIGS[selectedExam]}
                    onChange={(e) => {
                      const val = parseInt(e.target.value) || 0;
                      setTempMarks(prev => ({ ...prev, [sub]: val }));
                    }}
                    className="bg-black/60 border border-white/10 rounded-lg py-2 px-3 text-gold font-mono font-bold w-20 text-center text-xs" 
                  />
                </div>
              ))}
            </div>

            <div className="flex gap-4">
              <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setEditingStudent(null)}>Cancel</Button>
              <Button variant="gold" className="flex-1 rounded-xl" onClick={handleSaveMarks}>Synchronize &rarr;</Button>
            </div>
          </div>
        </div>
      )}

      {/* STUDENT VAULT CERTIFICATE MODAL */}
      {showCertModal && activeStudent && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-6 z-50">
          <div className="w-full max-w-xl bg-surface-raised border-4 border-double border-gold/40 rounded-[3rem] p-10 inner-glow shadow-2xl relative text-center">
            <div className="border border-gold/10 inline-block p-4 rounded-full bg-gold/5 max-w-max mx-auto mb-6">
              <i data-lucide="award" className="w-12 h-12 text-gold animate-pulse"></i>
            </div>
            
            <div className="space-y-4 mb-8">
              <h3 className="font-display font-black text-white uppercase tracking-wider text-xl italic mt-2">S.V.S.N Siddhartha Institutions</h3>
              <p className="text-zinc-400 uppercase font-bold text-[9px] tracking-[0.4em]">// Certificate of Excellence</p>
              
              <div className="h-px w-24 bg-gold/30 mx-auto my-4" />

              <p className="text-xs text-zinc-300 italic max-w-sm mx-auto leading-relaxed mt-2">
                This official digital credential is proud to certify that
              </p>
              <h2 className="text-3xl font-display font-black text-gold uppercase tracking-tight italic drop-shadow-lg">{activeStudent.name}</h2>
              <p className="text-xs text-zinc-300">
                has successfully cleared academic criteria for Grade <span className="font-black text-white">{activeStudent.class} ({activeStudent.section})</span> in compliance with Siddhartha School syllabus structures.
              </p>
            </div>

            <div className="flex gap-4">
              <Button variant="gold" className="flex-1 rounded-xl" onClick={() => window.print()}>Print / Save digital archive</Button>
              <Button variant="outline" className="rounded-xl" onClick={() => setShowCertModal(false)}>Close Vault</Button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

// Render the React App within the root context
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);

// Trigger Lucide icons replacing after mounting react trees
setTimeout(() => {
  lucide.createIcons();
}, 1000);
