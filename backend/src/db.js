const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');
const bcrypt = require('bcryptjs');

const dataDir = path.join(__dirname, '..', 'data');
const uploadsDir = path.join(__dirname, '..', 'uploads');

if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const dbPath = path.join(dataDir, 'task_manager.db');
const db = new DatabaseSync(dbPath);

// Enforce relational integrity and WAL mode for concurrency safety
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      user_id INTEGER PRIMARY KEY AUTOINCREMENT,
      roll_number TEXT UNIQUE,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('student', 'admin')),
      department TEXT DEFAULT '',
      designation TEXT DEFAULT '',
      semester TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS subjects (
      subject_id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject_name TEXT NOT NULL,
      subject_code TEXT NOT NULL UNIQUE COLLATE NOCASE,
      description TEXT DEFAULT '',
      created_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS student_subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL REFERENCES subjects(subject_id) ON DELETE CASCADE,
      enrolled_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(student_id, subject_id)
    );

    CREATE TABLE IF NOT EXISTS assignments (
      assignment_id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject_id INTEGER NOT NULL REFERENCES subjects(subject_id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      due_date TEXT NOT NULL,
      created_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS submissions (
      submission_id INTEGER PRIMARY KEY AUTOINCREMENT,
      assignment_id INTEGER NOT NULL REFERENCES assignments(assignment_id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
      file_name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Accepted', 'Declined')),
      remarks TEXT DEFAULT '',
      reviewed_at DATETIME,
      reviewed_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
      UNIQUE(assignment_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS announcements (
      announcement_id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      tag TEXT NOT NULL DEFAULT 'INFO' CHECK(tag IN ('URGENT', 'INFO', 'ADMIN', 'NOTICE')),
      created_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

function addDaysISO(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

function seedIfEmpty() {
  const countRow = db.prepare('SELECT COUNT(*) as count FROM users').get();
  if (countRow && countRow.count > 0) return;

  const hashAdmin = bcrypt.hashSync('admin123', 10);
  const hashStudent = bcrypt.hashSync('student123', 10);

  const insertUser = db.prepare(`
    INSERT INTO users (roll_number, full_name, email, password, role, department, designation, semester)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const adminRes = insertUser.run(
    null,
    'System Administrator',
    'admin@imcc.edu',
    hashAdmin,
    'admin',
    'Computer Applications',
    'Professor & Coordinator',
    ''
  );
  const adminId = Number(adminRes.lastInsertRowid);

  const s1Res = insertUser.run(
    '2501165',
    'Aishwarya Anand Shinde',
    'aishwarya@imcc.edu',
    hashStudent,
    'student',
    'MCA',
    '',
    'Semester II'
  );
  const s1Id = Number(s1Res.lastInsertRowid);

  const s2Res = insertUser.run(
    '2501174',
    'Apoorva Anand Sindagi',
    'apoorva@imcc.edu',
    hashStudent,
    'student',
    'MCA',
    '',
    'Semester II'
  );
  const s2Id = Number(s2Res.lastInsertRowid);

  const insertSubject = db.prepare(`
    INSERT INTO subjects (subject_name, subject_code, description, created_by)
    VALUES (?, ?, ?, ?)
  `);

  const sub1 = Number(
    insertSubject.run(
      'Database Management Systems',
      'CS201',
      'Relational design, ER modeling, SQL queries, normalization, and transactions.',
      adminId
    ).lastInsertRowid
  );
  const sub2 = Number(
    insertSubject.run(
      'Web Technologies',
      'CS202',
      'Modern full-stack web applications using HTML, CSS, JavaScript, React, and REST APIs.',
      adminId
    ).lastInsertRowid
  );
  const sub3 = Number(
    insertSubject.run(
      'Software Engineering',
      'CS203',
      'SDLC models, UML diagrams, requirement analysis, testing strategies, and Agile workflows.',
      adminId
    ).lastInsertRowid
  );
  const sub4 = Number(
    insertSubject.run(
      'Discrete Mathematics',
      'MA204',
      'Logic, set theory, relations, graph theory, and combinatorics for computing.',
      adminId
    ).lastInsertRowid
  );

  const enroll = db.prepare(`
    INSERT INTO student_subjects (student_id, subject_id) VALUES (?, ?)
  `);
  // Enroll both students in core subjects
  for (const sid of [sub1, sub2, sub3]) {
    enroll.run(s1Id, sid);
    enroll.run(s2Id, sid);
  }
  enroll.run(s1Id, sub4);

  const insertAssignment = db.prepare(`
    INSERT INTO assignments (subject_id, title, description, due_date, created_by)
    VALUES (?, ?, ?, ?, ?)
  `);

  const a1 = Number(
    insertAssignment.run(
      sub1,
      'ER Diagram & Normalization Report',
      'Design a complete Entity-Relationship diagram for an academic system and normalize the schema up to 3NF with SQL DDL statements.',
      addDaysISO(5),
      adminId
    ).lastInsertRowid
  );
  const a2 = Number(
    insertAssignment.run(
      sub2,
      'REST API Authentication Lab',
      'Build a JWT-based login and registration API with password hashing and role-based route protection. Upload a PDF report with screenshots.',
      addDaysISO(10),
      adminId
    ).lastInsertRowid
  );
  const a3 = Number(
    insertAssignment.run(
      sub3,
      'Use Case & Workflow Diagrams',
      'Submit UML Use Case and Activity/Workflow diagrams covering Student and Admin interactions along with brief descriptions.',
      addDaysISO(14),
      adminId
    ).lastInsertRowid
  );
  insertAssignment.run(
    sub4,
    'Graph Theory Problem Set',
    'Solve problems 1–10 on Eulerian paths, shortest paths, and spanning trees. Submit scanned PDF or typed document.',
    addDaysISO(7),
    adminId
  );

  // Create one realistic sample submission file on disk so admin download works immediately
  const sampleFile = 'seed-er-report-2501165.txt';
  const sampleContent = [
    'Student Task Manager System - Sample Submission',
    'Student: Aishwarya Anand Shinde (2501165)',
    'Assignment: ER Diagram & Normalization Report (CS201)',
    'Status: Submitted for review',
    '',
    'Tables normalized to 3NF:',
    '1. users (user_id PK, roll_number, full_name, email, password, role)',
    '2. subjects (subject_id PK, subject_name, subject_code, created_by FK)',
    '3. student_subjects (id PK, student_id FK, subject_id FK)',
    '4. assignments (assignment_id PK, subject_id FK, title, description, due_date)',
    '5. submissions (submission_id PK, assignment_id FK, student_id FK, status, remarks)',
  ].join('\n');
  fs.writeFileSync(path.join(uploadsDir, sampleFile), sampleContent, 'utf8');

  const insertSubmission = db.prepare(`
    INSERT INTO submissions (assignment_id, student_id, file_name, file_path, file_size, status, remarks)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertSubmission.run(
    a1,
    s1Id,
    'ER_Diagram_Report_2501165.txt',
    sampleFile,
    Buffer.byteLength(sampleContent, 'utf8'),
    'Pending',
    ''
  );

  const sampleFile2 = 'seed-usecase-2501174.txt';
  const sampleContent2 = [
    'Student Task Manager System - Sample Submission',
    'Student: Apoorva Anand Sindagi (2501174)',
    'Assignment: Use Case & Workflow Diagrams (CS203)',
    '',
    'Actors: Student, Admin',
    'Student use cases: Login/Register, Maintain Profile, View Subjects, View Assignments, Submit Assignments, View Status.',
    'Admin use cases: Login/Register, Maintain Profile, Manage Subjects, Manage Assignments, Review Submissions (Accept/Decline with Remarks).',
  ].join('\n');
  fs.writeFileSync(path.join(uploadsDir, sampleFile2), sampleContent2, 'utf8');

  insertSubmission.run(
    a3,
    s2Id,
    'UseCase_Workflow_2501174.txt',
    sampleFile2,
    Buffer.byteLength(sampleContent2, 'utf8'),
    'Accepted',
    'Well structured diagrams and clear actor descriptions.'
  );

  const insertAnnouncement = db.prepare(`
    INSERT INTO announcements (title, tag, created_by) VALUES (?, ?, ?)
  `);
  insertAnnouncement.run('Review pending assignment submissions before Friday', 'URGENT', adminId);
  insertAnnouncement.run('Mid-semester project documentation guidelines uploaded', 'INFO', adminId);
  insertAnnouncement.run('Verify student subject enrollments for Semester II', 'ADMIN', adminId);
  insertAnnouncement.run('All submissions must be uploaded prior to the due date', 'NOTICE', adminId);

  // Also ensure unused variable a2 isn't flagged in reviews (it stays unsubmitted for demo)
  void a2;
}

initSchema();
seedIfEmpty();

module.exports = { db, uploadsDir };
