import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import cors from "cors";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { fileURLToPath } from "url";

// Proper path detection for ESM
const __filename_esm = fileURLToPath(import.meta.url);
const __dirname_esm = path.dirname(__filename_esm);

const JWT_SECRET = process.env.JWT_SECRET || "super-secret-key-123";

// Determine if running in development mode.
// We are in dev mode if NOT in production OR if we're running server.ts directly (not in the bundled dist/ directory)
const isDev = process.env.NODE_ENV !== "production" || !__filename_esm.includes(path.join("dist", "server.cjs"));

// --- Mock Database ---

let users = [
  {
    id: "h0",
    username: "appdevoloper80@gmail.com",
    passwordHash: bcrypt.hashSync("admin123", 10),
    name: "Super Admin",
    role: "HEAD",
    branch: "Techno"
  },
  {
    id: "head-admin",
    username: "HEAD_ADMIN",
    passwordHash: bcrypt.hashSync("masterpassword", 10),
    name: "Head Administrator",
    role: "HEAD",
    branch: "Techno"
  },
  {
    id: "h1",
    username: "V.MADHAVI",
    passwordHash: bcrypt.hashSync("Madhavi148@", 10),
    name: "V. Madhavi",
    role: "HEAD",
    branch: "Techno"
  },
  {
    id: "h2",
    username: "head.olympiad",
    passwordHash: bcrypt.hashSync("admin123", 10),
    name: "Olympiad Head",
    role: "HEAD",
    branch: "Olympiad"
  },
  {
    id: "h3",
    username: "head.cbse",
    passwordHash: bcrypt.hashSync("admin123", 10),
    name: "CBSE Head",
    role: "HEAD",
    branch: "CBSE"
  },
  {
    id: "t1",
    username: "TEACHER143@",
    passwordHash: bcrypt.hashSync("MADAM/TEACHER143@", 10),
    name: "Senior Teacher",
    role: "TEACHER",
    branch: "Techno",
    assignedClasses: [{ class: "10th", section: "A" }]
  },
  {
    id: "t2",
    username: "teacher.olympiad",
    passwordHash: bcrypt.hashSync("teacher123", 10),
    name: "Olympiad Teacher",
    role: "TEACHER",
    branch: "Olympiad",
    assignedClasses: []
  },
  {
    id: "s1",
    username: "STUDENT001",
    passwordHash: bcrypt.hashSync("student123", 10),
    passwordPlain: "student123",
    name: "John Doe",
    role: "STUDENT",
    branch: "Techno",
    class: "10th",
    section: "A",
    marks: { 
      "FA1": { "Telugu": 90, "Hindi": 85, "English": 92, "Maths": 95, "Science": 88, "Social": 80, "IIT Maths": 98, "IIT Biology": 85, "IIT Physics": 90, "IIT Chemistry": 92 },
      "SA1": { "Telugu": 85, "Hindi": 80, "English": 90, "Maths": 92, "Science": 85, "Social": 78, "IIT Maths": 95, "IIT Biology": 82, "IIT Physics": 88, "IIT Chemistry": 90 }
    }
  },
  {
    id: "s2",
    username: "KID001",
    passwordHash: bcrypt.hashSync("kid123", 10),
    passwordPlain: "kid123",
    name: "Jane Smith",
    role: "STUDENT",
    branch: "Smart Kidz",
    class: "1st",
    section: "A",
    marks: { 
      "FA1": { "Telugu": 95, "Hindi": 90, "English": 98, "Maths": 100, "Science": 92, "Social": 88, "GK": 95, "Computer": 100 }
    }
  }
];

let examConfigs: Record<string, number> = {
  "FA1": 50,
  "FA2": 50,
  "FA3": 50,
  "FA4": 50,
  "SA1": 100,
  "SA2": 100
};

let certConfigs: Record<string, any> = {
  "Techno": {
    template: "Modern",
    requiredFields: ["name", "class", "section", "marks"],
    aiPrompt: "Generate a congratulatory message for a student who achieved excellence in their exams.",
    templateOptions: { accentColor: "#f59e0b" }
  },
  "Olympiad": {
    template: "Classic",
    requiredFields: ["name", "class", "marks"],
    aiPrompt: "Generate a formal recognition for a student's outstanding performance in the Olympiad exams.",
    templateOptions: { sealType: "Gold" }
  },
  "Smart Kidz": {
    template: "Playful",
    requiredFields: ["name", "class", "marks"],
    aiPrompt: "Generate a fun and encouraging message for a young student's academic progress.",
    templateOptions: { iconType: "Star" }
  },
  "CBSE": {
    template: "Standard",
    requiredFields: ["name", "class", "section", "marks"],
    aiPrompt: "Generate an official academic achievement statement for a CBSE student.",
    templateOptions: { borderWidth: 12 }
  }
};

const app = express();
const PORT = 3000;

  // --- Logging Middleware ---
  app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
    next();
  });

  app.use(cors());
  app.use(express.json());

  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", mode: process.env.NODE_ENV, timestamp: new Date().toISOString() });
  });

  // Auth Middleware
  const authenticateToken = (req: any, res: any, next: any) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) return res.sendStatus(401);

    jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
      if (err) return res.sendStatus(403);
      req.user = user;
      next();
    });
  };

  // API Routes
  app.post("/api/auth/login", (req, res) => {
    const { username, password, role, branch } = req.body;
    const user = users.find(u => u.username === username);

    if (user && bcrypt.compareSync(password, user.passwordHash)) {
      if (user.role !== role) {
        return res.status(401).json({ message: `Invalid role for this user` });
      }
      if ((user as any).branch !== branch) {
        return res.status(401).json({ message: `This user is not registered for the ${branch} branch` });
      }

      const token = jwt.sign({ username: user.username, role: user.role, id: user.id, branch: (user as any).branch }, JWT_SECRET);
      const { passwordHash, ...userWithoutPassword } = user;
      res.json({ user: userWithoutPassword, token });
    } else {
      res.status(401).json({ message: "Invalid username or password" });
    }
  });

  app.get("/api/auth/me", authenticateToken, (req: any, res) => {
    const user = users.find(u => u.id === req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    const { passwordHash, ...userWithoutPassword } = user;
    res.json(userWithoutPassword);
  });

  app.post("/api/head/update-profile", authenticateToken, (req: any, res) => {
    if (req.user.role !== "HEAD") return res.sendStatus(403);
    const { oldPassword, newUsername, newPassword } = req.body;

    const user = users.find(u => u.id === req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (bcrypt.compareSync(oldPassword, user.passwordHash)) {
      if (newUsername) user.username = newUsername;
      if (newPassword) user.passwordHash = bcrypt.hashSync(newPassword, 10);
      res.json({ message: "Profile updated successfully" });
    } else {
      res.status(400).json({ message: "Incorrect old password" });
    }
  });

  app.get("/api/head/teachers", authenticateToken, (req: any, res) => {
    if (req.user.role !== "HEAD") return res.sendStatus(403);
    const teacherList = users.filter(u => u.role === "TEACHER").map(({ passwordHash, ...u }) => u);
    res.json(teacherList);
  });

  app.post("/api/head/update-teacher", authenticateToken, (req: any, res) => {
    if (req.user.role !== "HEAD") return res.sendStatus(403);
    const { teacherId, newUsername, newPassword } = req.body;
    const teacher = users.find(u => u.id === teacherId && u.role === "TEACHER");
    if (teacher) {
      if (newUsername) teacher.username = newUsername;
      if (newPassword) teacher.passwordHash = bcrypt.hashSync(newPassword, 10);
      res.json({ message: "Teacher credentials updated" });
    } else {
      res.status(404).json({ message: "Teacher not found in your branch" });
    }
  });

  app.post("/api/head/update-student", authenticateToken, (req: any, res) => {
    if (req.user.role !== "HEAD") return res.sendStatus(403);
    const { studentId, newUsername, newPassword } = req.body;
    const student = users.find(u => u.id === studentId && u.role === "STUDENT") as any;
    if (student) {
      if (newUsername) student.username = newUsername;
      if (newPassword) {
        student.passwordHash = bcrypt.hashSync(newPassword, 10);
        student.passwordPlain = newPassword;
      }
      res.json({ message: "Student credentials updated" });
    } else {
      res.status(404).json({ message: "Student not found in your branch" });
    }
  });

  app.get("/api/exams/config", authenticateToken, (req, res) => {
    res.json(examConfigs);
  });

  app.post("/api/exams/config", authenticateToken, (req: any, res) => {
    if (req.user.role !== "HEAD" && req.user.role !== "TEACHER") return res.sendStatus(403);
    const { examId, maxMarks } = req.body;
    examConfigs[examId] = maxMarks;
    res.json({ message: "Exam configuration updated" });
  });

  app.get("/api/head/cert-config", authenticateToken, (req: any, res) => {
    if (req.user.role !== "HEAD") return res.sendStatus(403);
    const branch = req.user.branch;
    res.json(certConfigs[branch] || {});
  });

  app.post("/api/head/cert-config", authenticateToken, (req: any, res) => {
    if (req.user.role !== "HEAD") return res.sendStatus(403);
    const branch = req.user.branch;
    const { template, requiredFields, aiPrompt } = req.body;
    certConfigs[branch] = { template, requiredFields, aiPrompt };
    res.json({ message: "Certificate configuration updated" });
  });

  app.get("/api/students", authenticateToken, (req: any, res) => {
    if (req.user.role === "HEAD") {
      const studentList = users.filter(u => u.role === "STUDENT");
      res.json(studentList);
    } else if (req.user.role === "TEACHER") {
      const user = users.find(u => u.id === req.user.id) as any;
      const studentList = users.filter(u => u.role === "STUDENT" && (u as any).branch === user.branch);
      res.json(studentList);
    } else {
      res.sendStatus(403);
    }
  });

  app.post("/api/students/marks", authenticateToken, (req: any, res) => {
    if (req.user.role !== "HEAD" && req.user.role !== "TEACHER") return res.sendStatus(403);
    const { studentId, examId, marks } = req.body;

    if (!studentId || !examId || !marks || typeof marks !== 'object') {
      return res.status(400).json({ message: "Invalid payload: studentId, examId, and marks object are required" });
    }

    const student = users.find(u => u.id === studentId && u.role === "STUDENT") as any;
    
    if (student) {
      if (req.user.role === "TEACHER" && student.branch !== req.user.branch) {
        return res.status(403).json({ message: "Access denied: Student belongs to a different branch" });
      }

      // Validate mark values
      const maxPossibleMarks = examConfigs[examId] || 100;
      const invalidMarks = Object.entries(marks).filter(([_, val]) => typeof val !== 'number' || val < 0 || val > maxPossibleMarks);
      
      if (invalidMarks.length > 0) {
        return res.status(400).json({ message: `Invalid mark values for: ${invalidMarks.map(([k]) => k).join(', ')}. Must be 0-${maxPossibleMarks}.` });
      }

      student.marks[examId] = { ...(student.marks[examId] || {}), ...marks };
      res.json(student);
    } else {
      res.status(404).json({ message: "Student not found" });
    }
  });

  app.post("/api/students", authenticateToken, (req: any, res) => {
    if (req.user.role !== "HEAD" && req.user.role !== "TEACHER") return res.sendStatus(403);
    const { name, username, password, branch, class: className, section } = req.body;
    
    // Authorization check
    if (req.user.role === "TEACHER" && branch !== req.user.branch) {
      return res.status(403).json({ message: "You can only add students to your own branch" });
    }

    if (users.find(u => u.username === username)) {
      return res.status(400).json({ message: "Username already exists" });
    }

    const newStudent: any = {
      id: `s_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name,
      username,
      passwordHash: bcrypt.hashSync(password, 10),
      passwordPlain: password,
      role: "STUDENT",
      branch,
      class: className,
      section,
      marks: {}
    };
    users.push(newStudent);
    res.status(201).json(newStudent);
  });

  app.delete("/api/students/:id", authenticateToken, (req: any, res) => {
    if (req.user.role !== "HEAD" && req.user.role !== "TEACHER") return res.sendStatus(403);
    const { id } = req.params;
    const student = users.find(u => u.id === id && u.role === "STUDENT") as any;
    
    if (student) {
      if (req.user.role === "TEACHER" && student.branch !== req.user.branch) {
        return res.status(403).json({ message: "Access denied" });
      }
      users = users.filter(u => u.id !== id);
      res.json({ message: "Student deleted successfully" });
    } else {
      res.status(404).json({ message: "Student not found in your branch" });
    }
  });

  app.post("/api/head/teachers", authenticateToken, (req: any, res) => {
    if (req.user.role !== "HEAD") return res.sendStatus(403);
    const head = users.find(u => u.id === req.user.id) as any;
    const { name, username, password } = req.body;
    
    if (users.find(u => u.username === username)) {
      return res.status(400).json({ message: "Username already exists" });
    }

    const newTeacher: any = {
      id: `t_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name,
      username,
      passwordHash: bcrypt.hashSync(password, 10),
      role: "TEACHER",
      branch: head.branch,
      assignedClasses: []
    };
    users.push(newTeacher);
    res.status(201).json(newTeacher);
  });

  app.delete("/api/head/teachers/:id", authenticateToken, (req: any, res) => {
    if (req.user.role !== "HEAD") return res.sendStatus(403);
    const head = users.find(u => u.id === req.user.id) as any;
    const { id } = req.params;
    const teacher = users.find(u => u.id === id && u.role === "TEACHER" && (u as any).branch === head.branch);
    if (teacher) {
      users = users.filter(u => u.id !== id);
      res.json({ message: "Teacher deleted successfully" });
    } else {
      res.status(404).json({ message: "Teacher not found in your branch" });
    }
  });

  // --- Attendance Database & REST Endpoints ---
  interface AttendanceRecord {
    id: string;
    studentId: string;
    date: string;
    status: "PRESENT" | "ABSENT" | "LATE";
    class: string;
    section: string;
    branch: string;
    markedBy: string;
    updatedAt: string;
  }

  let attendanceList: AttendanceRecord[] = [
    {
      id: "att_1",
      studentId: "s1",
      date: new Date().toISOString().split("T")[0],
      status: "PRESENT",
      class: "10th",
      section: "A",
      branch: "Techno",
      markedBy: "t1",
      updatedAt: new Date().toISOString()
    }
  ];

  app.get("/api/attendance", authenticateToken, (req: any, res) => {
    const { class: className, section, date } = req.query;
    if (!className || !section || !date) {
      return res.status(400).json({ message: "Missing class, section, or date query parameters" });
    }

    const branch = req.user.branch || "Techno";
    const records = attendanceList.filter(
      r => r.class === className && r.section === section && r.date === date && r.branch === branch
    );
    res.json(records);
  });

  app.get("/api/attendance/student/:studentId", authenticateToken, (req: any, res) => {
    if (req.user.role === "STUDENT" && req.user.id !== req.params.studentId) {
      return res.status(403).json({ message: "Access Denied: You can only query your own records" });
    }
    const studentRecords = attendanceList.filter(
      r => r.studentId === req.params.studentId
    );
    res.json(studentRecords);
  });

  app.post("/api/attendance", authenticateToken, (req: any, res) => {
    if (req.user.role !== "HEAD" && req.user.role !== "TEACHER") {
      return res.sendStatus(403);
    }

    const { date, class: className, section, records } = req.body;
    if (!date || !className || !section || !Array.isArray(records)) {
      return res.status(400).json({ message: "Invalid payload: date, class, section, and records array are required" });
    }

    const branch = req.user.branch || "Techno";
    const markedBy = req.user.id;
    const updatedAt = new Date().toISOString();

    for (const r of records) {
      if (!r.studentId || !r.status) continue;

      const existingIdx = attendanceList.findIndex(
        item => item.date === date && item.studentId === r.studentId
      );

      const recordData: AttendanceRecord = {
        id: existingIdx !== -1 ? attendanceList[existingIdx].id : `att_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        studentId: r.studentId,
        date,
        status: r.status,
        class: className,
        section,
        branch,
        markedBy,
        updatedAt
      };

      if (existingIdx !== -1) {
        attendanceList[existingIdx] = recordData;
      } else {
        attendanceList.push(recordData);
      }
    }

    // Filter and return updated records
    const updatedRecords = attendanceList.filter(
      r => r.class === className && r.section === section && r.date === date && r.branch === branch
    );
    res.json({ message: "Attendance captured successfully", records: updatedRecords });
  });

  async function startStandaloneServer() {
    if (process.env.VERCEL) {
      console.log("[SERVER] Running in Vercel Serverless environment. Standalone server will not start.");
      return;
    }

    // Vite middleware for development
    if (isDev) {
      console.log("[SERVER] Starting in DEVELOPMENT mode with Vite middleware");
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa",
        root: process.cwd(),
      });
      app.use(vite.middlewares);
    } else {
      // In production, server.cjs is in the dist/ folder.
      // So __dirname (global in CJS) IS the absolute path to the dist directory.
      // In ESM (dev), we use our detected path.
      const distPath = (typeof __dirname !== 'undefined' ? __dirname : __dirname_esm);
      
      console.log(`[SERVER] Starting in PRODUCTION mode`);
      console.log(`[PROD] Serving from dist folder: ${distPath}`);
      
      // Serve static files first
      app.use(express.static(distPath));
      
      // SPA Fallback: Send index.html for all other non-API routes
      app.get('*', (req, res) => {
        // If it's an API request that reached here, it's a 404
        if (req.path.startsWith('/api/')) {
          return res.status(404).json({ message: "API endpoint not found" });
        }

        // If it looks like a file but wasn't served by express.static, it's a 404
        if (req.path.includes('.') && !req.path.endsWith('.html')) {
          return res.status(404).send('Not found');
        }

        const indexPath = path.join(distPath, 'index.html');
        res.sendFile(indexPath, (err) => {
          if (err) {
            console.error(`[PROD ERROR] Failed to send index.html: ${err.message}`);
            res.status(404).send("Application shell missing.");
          }
        });
      });
    }

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  }

  startStandaloneServer();

  export default app;
