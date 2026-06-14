import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion } from 'motion/react';
import { 
  Calendar, 
  Check, 
  Clock, 
  X, 
  Search, 
  Save, 
  RefreshCw,
  Users
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { 
  Student, 
  User, 
  fetchApi, 
  SECTIONS, 
  BRANCHES 
} from '../App';
import { 
  isFirestoreActive, 
  syncAttendanceToFirestore, 
  loadAttendanceFromFirestore 
} from '../firebase';

// Custom reusable components matching SVSN theme
const GlassCard = React.memo(({ children, className, ...props }: any) => (
  <div 
    className={`relative bg-white/[0.03] backdrop-blur-2xl border border-white/10 rounded-2xl md:rounded-[2rem] shadow-[0_15px_30px_rgba(0,0,0,0.4)] inner-glow overflow-hidden ${className}`}
    {...props}
  >
    <div className="absolute inset-0 bg-gradient-to-br from-white/[0.05] to-transparent pointer-events-none" />
    <div className="relative z-10 p-4 sm:p-6">
      {children}
    </div>
  </div>
));

const Badge = React.memo(({ children, variant = 'info', className = '' }: any) => {
  const styles: Record<string, string> = {
    success: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400',
    danger: 'bg-red-500/10 border-red-500/30 text-red-400',
    warning: 'bg-amber-500/10 border-amber-500/30 text-amber-400',
    info: 'bg-blue-500/10 border-blue-500/30 text-blue-400',
  };
  return (
    <span className={`px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider border ${styles[variant]} ${className}`}>
      {children}
    </span>
  );
});

export default function AttendanceView({ 
  user, 
  students, 
  branch 
}: { 
  user: User; 
  students: Student[]; 
  branch: string; 
}) {
  const fullBranchInfo = useMemo(() => BRANCHES.find(b => b.id === branch), [branch]);
  const grades = useMemo(() => fullBranchInfo?.grades || ['10th'], [fullBranchInfo]);

  // Filters state
  const [selectedClass, setSelectedClass] = useState(grades[grades.length - 1]);
  const [selectedSection, setSelectedSection] = useState('A');
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });
  const [searchTerm, setSearchTerm] = useState('');

  // Attendance local editing state index by studentId
  const [attendanceStates, setAttendanceStates] = useState<Record<string, 'PRESENT' | 'ABSENT' | 'LATE'>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [dbState, setDbState] = useState<'LOCAL' | 'FIRESTORE'>('LOCAL');
  const [syncMessage, setSyncMessage] = useState('All offline records active.');

  // Refresh and load existing attendance records
  const fetchAttendanceRecords = useCallback(async () => {
    if (!selectedClass || !selectedSection || !selectedDate) return;
    setIsLoadingLogs(true);
    
    try {
      const firestoreConnected = isFirestoreActive();
      setDbState(firestoreConnected ? 'FIRESTORE' : 'LOCAL');

      let mergedRecords: Record<string, 'PRESENT' | 'ABSENT' | 'LATE'> = {};

      if (firestoreConnected) {
        setSyncMessage("Connecting to secure cloud school database...");
        const firestoreData = await loadAttendanceFromFirestore(selectedDate, selectedClass, selectedSection, branch);
        mergedRecords = { ...firestoreData };
      }

      const url = `/api/attendance?class=${encodeURIComponent(selectedClass)}&section=${encodeURIComponent(selectedSection)}&date=${encodeURIComponent(selectedDate)}`;
      const res = await fetchApi(url);
      
      if (res.ok) {
        const serverData = await res.json();
        serverData.forEach((record: any) => {
          if (record.studentId && record.status && !mergedRecords[record.studentId]) {
            mergedRecords[record.studentId] = record.status;
          }
        });
        if (firestoreConnected) {
          setSyncMessage("Attendance files protected and backed up in cloud database.");
        } else {
          setSyncMessage("Local database linked. Cloud connection ready for real-time backup.");
        }
      } else {
        if (!firestoreConnected) {
          setSyncMessage("Offline storage active. Your changes are saved safely on this device.");
        }
      }

      setAttendanceStates(mergedRecords);
    } catch (err) {
      console.error("Could not fetch attendance roster:", err);
    } finally {
      setIsLoadingLogs(false);
    }
  }, [selectedClass, selectedSection, selectedDate, branch]);

  // Load roster whenever filter changes
  useEffect(() => {
    fetchAttendanceRecords();
  }, [fetchAttendanceRecords]);

  // Filter students belonging to branch, class, and section
  const currentStudents = useMemo(() => {
    return students.filter(s => {
      const matchesBranchClassSec = s.branch === branch && s.class === selectedClass && s.section === selectedSection;
      if (!matchesBranchClassSec) return false;
      if (!searchTerm) return true;
      const term = searchTerm.toLowerCase();
      return s.name.toLowerCase().includes(term) || s.username.toLowerCase().includes(term);
    });
  }, [students, branch, selectedClass, selectedSection, searchTerm]);

  // Calculate stats based on current students and state
  const stats = useMemo(() => {
    const total = currentStudents.length;
    let present = 0;
    let absent = 0;
    let late = 0;

    currentStudents.forEach(s => {
      const status = attendanceStates[s.id] || 'PRESENT'; // default to PRESENT if unmarked
      if (status === 'PRESENT') present++;
      else if (status === 'ABSENT') absent++;
      else if (status === 'LATE') late++;
    });

    const attendanceRate = total > 0 ? Math.round((present / total) * 100) : 100;

    return { total, present, absent, late, attendanceRate };
  }, [currentStudents, attendanceStates]);

  // Handle single status change
  const setStudentStatus = (studentId: string, status: 'PRESENT' | 'ABSENT' | 'LATE') => {
    setAttendanceStates(prev => ({
      ...prev,
      [studentId]: status
    }));
  };

  // Mark all filtered list as PRESENT
  const markAllAsPresent = () => {
    const nextStates = { ...attendanceStates };
    currentStudents.forEach(s => {
      nextStates[s.id] = 'PRESENT';
    });
    setAttendanceStates(nextStates);
  };

  // Submit and upload records
  const handleSaveAttendance = async () => {
    setIsSaving(true);
    try {
      const recordsToUpload = currentStudents.map(s => ({
        studentId: s.id,
        status: attendanceStates[s.id] || 'PRESENT'
      }));

      const saveRes = await fetchApi('/api/attendance', {
        method: 'POST',
        body: JSON.stringify({
          date: selectedDate,
          class: selectedClass,
          section: selectedSection,
          records: recordsToUpload
        })
      });

      if (!saveRes.ok) {
        throw new Error("Local backend reject transmission.");
      }

      const firestoreConnected = isFirestoreActive();
      let firestoreSyncedOk = false;
      
      if (firestoreConnected) {
        const fullCloudPayload = currentStudents.map(s => ({
          id: `${selectedDate}_${s.id}`,
          studentId: s.id,
          date: selectedDate,
          status: attendanceStates[s.id] || 'PRESENT',
          class: selectedClass,
          section: selectedSection,
          branch,
          markedBy: user.id,
          updatedAt: new Date().toISOString()
        }));

        firestoreSyncedOk = await syncAttendanceToFirestore(fullCloudPayload);
      }

      confetti({
        particleCount: 150,
        spread: 90,
        origin: { y: 0.6 },
        colors: ['#f59e0b', '#10b981', '#ffffff', '#00f0ff']
      });

      const modeMsg = firestoreConnected && firestoreSyncedOk 
        ? "Perfectly saved and synced with cloud servers." 
        : "Successfully saved to your school browser records.";
      
      alert(`[Attendance Updated]\nClass: ${selectedClass} (${selectedSection})\nDate: ${selectedDate}\nStatus: ${modeMsg}`);
      
      fetchAttendanceRecords();
    } catch (error) {
      console.error("Save failed:", error);
      alert("Uh-oh! Could not save attendance. Please double check internet connection and try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 md:space-y-10">
      {/* Metrics Summary Blocks */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 md:gap-6">
        <GlassCard className="border-t-2 border-t-gold/40 relative col-span-2 sm:col-span-1">
          <div className="space-y-1">
            <p className="text-[9px] uppercase font-bold text-gold tracking-wider">Total Students</p>
            <p className="text-2xl md:text-4xl font-black font-display text-white">{stats.total}</p>
            <p className="text-[8px] text-zinc-500 uppercase">In selected class</p>
          </div>
        </GlassCard>

        <GlassCard className="border-t-2 border-t-emerald-500/40 relative">
          <div className="space-y-1">
            <p className="text-[9px] uppercase font-bold text-emerald-400 tracking-wider">Present</p>
            <p className="text-2xl md:text-4xl font-black font-display text-emerald-400">{stats.present}</p>
            <p className="text-[8px] text-zinc-500 uppercase">Attending today</p>
          </div>
        </GlassCard>

        <GlassCard className="border-t-2 border-t-red-500/40 relative">
          <div className="space-y-1">
            <p className="text-[9px] uppercase font-bold text-red-400 tracking-wider">Absent Mode</p>
            <p className="text-2xl md:text-4xl font-black font-display text-red-400">{stats.absent}</p>
            <p className="text-[8px] text-zinc-500 uppercase">Not in class</p>
          </div>
        </GlassCard>

        <GlassCard className="border-t-2 border-t-amber-500/40 relative">
          <div className="space-y-1">
            <p className="text-[9px] uppercase font-bold text-amber-400 tracking-wider">Late Arrivals</p>
            <p className="text-2xl md:text-4xl font-black font-display text-amber-400">{stats.late}</p>
            <p className="text-[8px] text-zinc-500 uppercase">Arrived late</p>
          </div>
        </GlassCard>

        <GlassCard className="border-t-2 border-t-blue-500/40 relative col-span-2 lg:col-span-1 bg-gradient-to-br from-blue-950/10 to-transparent">
          <div className="space-y-1">
            <p className="text-[9px] uppercase font-bold text-blue-400 tracking-wider">Attendance Rate</p>
            <p className="text-2xl md:text-4xl font-black font-display text-blue-400">{stats.attendanceRate}%</p>
            <div className="w-full bg-white/5 h-1 rounded-full overflow-hidden mt-1">
              <div 
                className="bg-blue-500 h-full rounded-full transition-all duration-500" 
                style={{ width: `${stats.attendanceRate}%` }}
              />
            </div>
          </div>
        </GlassCard>
      </div>

      {/* Roster Filter Control Hub */}
      <GlassCard className="p-4 md:p-6">
        <div className="flex flex-col lg:flex-row gap-4 justify-between items-stretch lg:items-center">
          
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center flex-1">
            {/* Search Input */}
            <div className="relative group w-full md:w-64">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gold/60" />
              <input 
                type="text" 
                placeholder="Search students..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-black/60 border border-white/20 rounded-xl pl-11 pr-4 py-3 text-[11px] font-bold tracking-wider placeholder-zinc-500 focus:outline-none focus:border-gold/50 text-white w-full transition-all shadow-inner"
              />
            </div>

            {/* Class and Section selectors */}
            <div className="flex bg-black/60 rounded-xl border border-white/20 shadow-inner w-full md:w-auto">
              <select 
                value={selectedClass} 
                onChange={(e) => setSelectedClass(e.target.value)}
                className="bg-transparent px-3 py-2 text-[11px] font-bold tracking-wider focus:outline-none text-gold cursor-pointer hover:bg-gold/5 rounded-l-xl flex-1 md:flex-none text-center"
              >
                {grades.map(c => <option key={c} value={c} className="bg-surface">{c} Grade</option>)}
              </select>
              <div className="w-px h-5 bg-white/10 self-center" />
              <select 
                value={selectedSection} 
                onChange={(e) => setSelectedSection(e.target.value)}
                className="bg-transparent px-3 py-2 text-[11px] font-bold tracking-wider focus:outline-none text-gold cursor-pointer hover:bg-gold/5 rounded-r-xl flex-1 md:flex-none text-center"
              >
                {SECTIONS.map(s => <option key={s} value={s} className="bg-surface">Sec {s}</option>)}
              </select>
            </div>

            {/* Date selector */}
            <div className="relative flex items-center bg-black/60 rounded-xl border border-white/20 px-3 py-1 shadow-inner w-full md:w-auto">
              <Calendar className="w-4 h-4 text-gold/70 mr-2" />
              <input 
                type="date" 
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-[11px] font-bold focus:outline-none text-gold cursor-pointer py-1.5 w-full md:w-auto"
              />
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2 mt-2 lg:mt-0">
            <button
              onClick={markAllAsPresent}
              disabled={currentStudents.length === 0}
              className="flex-1 lg:flex-none h-11 px-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 text-[10px] uppercase font-black tracking-wider leading-none disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              Mark All Present
            </button>
            <button
              onClick={fetchAttendanceRecords}
              className="p-3 rounded-xl border border-white/10 hover:bg-white/5 text-gold hover:text-white transition-all flex items-center justify-center"
              title="Refresh student list"
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingLogs ? 'animate-spin' : ''}`} />
            </button>
          </div>

        </div>
      </GlassCard>

      {/* Cloud Synchronizer Status Banner */}
      <GlassCard className="p-3 py-3 border-l-4 border-l-gold bg-black/25">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div className="flex items-center gap-2.5">
            <div className="relative flex h-2.5 w-2.5">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${dbState === 'FIRESTORE' ? 'bg-emerald-400' : 'bg-blue-400'}`}></span>
              <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${dbState === 'FIRESTORE' ? 'bg-emerald-500' : 'bg-blue-500'}`}></span>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold tracking-wider text-white leading-none mb-0.5">
                {dbState === 'FIRESTORE' ? "Google Cloud Server Online" : "Safe Offline Storage Active"}
              </p>
              <p className="text-[9px] text-zinc-500 font-medium">{syncMessage}</p>
            </div>
          </div>
          <Badge variant={dbState === 'FIRESTORE' ? 'success' : 'info'} className="text-[8px]">
            Sync Status: {dbState}
          </Badge>
        </div>
      </GlassCard>

      {/* Main Student Roster table */}
      <GlassCard className="p-0 border-white/10 shadow-2xl overflow-hidden" hover={false}>
        {isLoadingLogs ? (
          <div className="flex flex-col items-center justify-center p-14 md:p-24 gap-3">
            <div className="w-10 h-10 border-2 border-gold/15 border-t-gold rounded-full animate-spin" />
            <p className="text-[9px] uppercase font-bold tracking-wider text-gold">Loading Student Roster...</p>
          </div>
        ) : currentStudents.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-14 md:p-24 text-center">
            <div className="w-12 h-12 bg-white/5 border border-white/10 rounded-xl flex items-center justify-center mb-4">
              <Users className="w-6 h-6 text-gold/40" />
            </div>
            <p className="text-xs uppercase tracking-wider font-extrabold text-white mb-1">No Students Enrolled</p>
            <p className="text-[11px] text-zinc-500 max-w-xs">No children found in grade {selectedClass} ({selectedSection}). Please add students in the "Students & Grades" tab first.</p>
          </div>
        ) : (
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="bg-white/[0.04] border-b border-white/10">
                  <th className="px-5 py-4 text-[10px] font-bold uppercase tracking-wider text-white/70">Student Name</th>
                  <th className="px-5 py-4 text-[10px] font-bold uppercase tracking-wider text-white/70">Class / Section</th>
                  <th className="px-5 py-4 text-[10px] font-bold uppercase tracking-wider text-white/70 text-right">Attendance Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {currentStudents.map((student, idx) => {
                  const currentStatus = attendanceStates[student.id] || 'PRESENT';
                  return (
                    <motion.tr 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.02 }}
                      key={student.id} 
                      className="hover:bg-white/[0.01] transition-colors"
                    >
                      <td className="px-5 py-3 md:py-4 min-w-0">
                        <p className="font-extrabold text-[12px] text-white uppercase tracking-wider truncate max-w-[150px] sm:max-w-[200px]" title={student.name}>{student.name}</p>
                        <p className="text-[8px] text-zinc-500 font-bold">Roll ID: {student.id.slice(-6).toUpperCase()}</p>
                      </td>
                      <td className="px-5 py-3 md:py-4">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                          Grade {student.class} - Section {student.section}
                        </span>
                      </td>
                      <td className="px-5 py-3 md:py-4">
                        <div className="flex gap-1.5 justify-end">
                          {/* Present Selector Button */}
                          <button
                            onClick={() => setStudentStatus(student.id, 'PRESENT')}
                            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg font-bold text-[9px] uppercase tracking-wider border transition-all ${
                              currentStatus === 'PRESENT' 
                                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400 font-extrabold shadow-[0_0_10px_rgba(16,185,129,0.2)]' 
                                : 'bg-transparent border-white/5 text-zinc-500 hover:border-white/10 hover:text-white'
                            }`}
                          >
                            <Check className="w-3 h-3" /> Present
                          </button>

                          {/* Absent Selector Button */}
                          <button
                            onClick={() => setStudentStatus(student.id, 'ABSENT')}
                            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg font-bold text-[9px] uppercase tracking-wider border transition-all ${
                              currentStatus === 'ABSENT' 
                                ? 'bg-red-500/20 border-red-500/50 text-red-400 font-extrabold shadow-[0_0_10px_rgba(239,68,68,0.2)]' 
                                : 'bg-transparent border-white/5 text-zinc-500 hover:border-white/10 hover:text-white'
                            }`}
                          >
                            <X className="w-3 h-3" /> Absent
                          </button>

                          {/* Late Selector Button */}
                          <button
                            onClick={() => setStudentStatus(student.id, 'LATE')}
                            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg font-bold text-[9px] uppercase tracking-wider border transition-all ${
                              currentStatus === 'LATE' 
                                ? 'bg-amber-500/20 border-amber-500/50 text-amber-400 font-extrabold shadow-[0_0_10px_rgba(245,158,11,0.2)]' 
                                : 'bg-transparent border-white/5 text-zinc-500 hover:border-white/10 hover:text-white'
                            }`}
                          >
                            <Clock className="w-3 h-3" /> Late
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      {/* Save Button */}
      {currentStudents.length > 0 && (
        <div className="flex justify-end pt-2">
          <button 
            disabled={isSaving}
            onClick={handleSaveAttendance}
            className="w-full sm:w-auto h-12 md:h-14 px-8 bg-gold hover:bg-gold-light text-black font-extrabold uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-gold-glow-lg transition-all text-[11px] disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                Saving Changes...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" /> Save Attendance Records
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}

