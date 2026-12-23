const express = require('express');
const { db } = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/subjects
// Students: only subjects mapped to them; Admin: all subjects
router.get('/', authenticate, (req, res) => {
  try {
    const search = String(req.query.search || '').trim();
    const like = `%${search}%`;

    if (req.user.role === 'admin') {
      const rows = db.prepare(`
        SELECT
          s.subject_id,
          s.subject_name,
          s.subject_code,
          s.description,
          s.created_by,
          s.created_at,
          u.full_name AS created_by_name,
          (SELECT COUNT(*) FROM student_subjects ss WHERE ss.subject_id = s.subject_id) AS student_count,
          (SELECT COUNT(*) FROM assignments a WHERE a.subject_id = s.subject_id) AS assignment_count
        FROM subjects s
        LEFT JOIN users u ON u.user_id = s.created_by
        WHERE (? = '' OR s.subject_name LIKE ? OR s.subject_code LIKE ? OR s.description LIKE ?)
        ORDER BY s.created_at DESC, s.subject_id DESC
      `).all(search, like, like, like);
      return res.json({ subjects: rows });
    }

    const rows = db.prepare(`
      SELECT
        s.subject_id,
        s.subject_name,
        s.subject_code,
        s.description,
        s.created_at,
        (SELECT COUNT(*) FROM assignments a WHERE a.subject_id = s.subject_id) AS assignment_count,
        (SELECT COUNT(*) FROM submissions sub
          JOIN assignments a2 ON a2.assignment_id = sub.assignment_id
          WHERE a2.subject_id = s.subject_id AND sub.student_id = ?) AS submitted_count
      FROM subjects s
      INNER JOIN student_subjects ss ON ss.subject_id = s.subject_id
      WHERE ss.student_id = ?
        AND (? = '' OR s.subject_name LIKE ? OR s.subject_code LIKE ? OR s.description LIKE ?)
      ORDER BY s.subject_name ASC
    `).all(req.user.user_id, req.user.user_id, search, like, like, like);

    return res.json({ subjects: rows });
  } catch (err) {
    console.error('Get subjects error:', err);
    return res.status(500).json({ error: 'Failed to load subjects.' });
  }
});

// POST /api/subjects (Admin only)
router.post('/', authenticate, requireRole('admin'), (req, res) => {
  try {
    const { subject_name, subject_code, description = '' } = req.body || {};
    const cleanName = String(subject_name || '').trim();
    const cleanCode = String(subject_code || '').trim().toUpperCase();
    const cleanDesc = String(description || '').trim();

    if (!cleanName) {
      return res.status(400).json({ error: 'Subject name cannot be empty.' });
    }
    if (!cleanCode) {
      return res.status(400).json({ error: 'Subject code cannot be empty.' });
    }

    const existing = db.prepare('SELECT subject_id FROM subjects WHERE subject_code = ?').get(cleanCode);
    if (existing) {
      return res.status(409).json({ error: 'Subject code must be unique.' });
    }

    const result = db.prepare(`
      INSERT INTO subjects (subject_name, subject_code, description, created_by)
      VALUES (?, ?, ?, ?)
    `).run(cleanName, cleanCode, cleanDesc, req.user.user_id);

    const subject = db.prepare(`
      SELECT s.*, 0 AS student_count, 0 AS assignment_count
      FROM subjects s WHERE s.subject_id = ?
    `).get(Number(result.lastInsertRowid));

    return res.status(201).json({ message: 'Subject added successfully.', subject });
  } catch (err) {
    console.error('Create subject error:', err);
    return res.status(500).json({ error: 'Failed to create subject.' });
  }
});

// PUT /api/subjects/:id (Admin only)
router.put('/:id', authenticate, requireRole('admin'), (req, res) => {
  try {
    const subjectId = Number(req.params.id);
    const { subject_name, subject_code, description = '' } = req.body || {};
    const cleanName = String(subject_name || '').trim();
    const cleanCode = String(subject_code || '').trim().toUpperCase();
    const cleanDesc = String(description || '').trim();

    const existing = db.prepare('SELECT * FROM subjects WHERE subject_id = ?').get(subjectId);
    if (!existing) {
      return res.status(404).json({ error: 'Subject not found.' });
    }
    if (!cleanName) {
      return res.status(400).json({ error: 'Subject name cannot be empty.' });
    }
    if (!cleanCode) {
      return res.status(400).json({ error: 'Subject code cannot be empty.' });
    }

    const codeConflict = db
      .prepare('SELECT subject_id FROM subjects WHERE subject_code = ? AND subject_id != ?')
      .get(cleanCode, subjectId);
    if (codeConflict) {
      return res.status(409).json({ error: 'Subject code must be unique.' });
    }

    db.prepare(`
      UPDATE subjects
      SET subject_name = ?, subject_code = ?, description = ?
      WHERE subject_id = ?
    `).run(cleanName, cleanCode, cleanDesc, subjectId);

    const subject = db.prepare(`
      SELECT s.*,
        (SELECT COUNT(*) FROM student_subjects ss WHERE ss.subject_id = s.subject_id) AS student_count,
        (SELECT COUNT(*) FROM assignments a WHERE a.subject_id = s.subject_id) AS assignment_count
      FROM subjects s WHERE s.subject_id = ?
    `).get(subjectId);

    return res.json({ message: 'Subject updated successfully.', subject });
  } catch (err) {
    console.error('Update subject error:', err);
    return res.status(500).json({ error: 'Failed to update subject.' });
  }
});

// DELETE /api/subjects/:id (Admin only)
router.delete('/:id', authenticate, requireRole('admin'), (req, res) => {
  try {
    const subjectId = Number(req.params.id);
    const result = db.prepare('DELETE FROM subjects WHERE subject_id = ?').run(subjectId);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Subject not found.' });
    }
    return res.json({ message: 'Subject deleted successfully.' });
  } catch (err) {
    console.error('Delete subject error:', err);
    return res.status(500).json({ error: 'Failed to delete subject.' });
  }
});

// GET /api/subjects/:id/students (Admin only) — list all students with enrolled flag
router.get('/:id/students', authenticate, requireRole('admin'), (req, res) => {
  try {
    const subjectId = Number(req.params.id);
    const subject = db.prepare('SELECT * FROM subjects WHERE subject_id = ?').get(subjectId);
    if (!subject) {
      return res.status(404).json({ error: 'Subject not found.' });
    }

    const students = db.prepare(`
      SELECT
        u.user_id,
        u.full_name,
        u.roll_number,
        u.email,
        u.semester,
        CASE WHEN ss.id IS NOT NULL THEN 1 ELSE 0 END AS enrolled
      FROM users u
      LEFT JOIN student_subjects ss
        ON ss.student_id = u.user_id AND ss.subject_id = ?
      WHERE u.role = 'student'
      ORDER BY u.full_name ASC
    `).all(subjectId);

    return res.json({ subject, students });
  } catch (err) {
    console.error('Get subject students error:', err);
    return res.status(500).json({ error: 'Failed to load student enrollments.' });
  }
});

// PUT /api/subjects/:id/students (Admin only) — replace enrolled student list
router.put('/:id/students', authenticate, requireRole('admin'), (req, res) => {
  try {
    const subjectId = Number(req.params.id);
    const { student_ids } = req.body || {};

    const subject = db.prepare('SELECT * FROM subjects WHERE subject_id = ?').get(subjectId);
    if (!subject) {
      return res.status(404).json({ error: 'Subject not found.' });
    }

    if (!Array.isArray(student_ids)) {
      return res.status(400).json({ error: 'student_ids must be an array.' });
    }

    const validIds = [...new Set(student_ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))];

    db.exec('BEGIN TRANSACTION');
    try {
      db.prepare('DELETE FROM student_subjects WHERE subject_id = ?').run(subjectId);
      const insert = db.prepare('INSERT OR IGNORE INTO student_subjects (student_id, subject_id) VALUES (?, ?)');
      const checkStudent = db.prepare("SELECT user_id FROM users WHERE user_id = ? AND role = 'student'");
      for (const sid of validIds) {
        if (checkStudent.get(sid)) {
          insert.run(sid, subjectId);
        }
      }
      db.exec('COMMIT');
    } catch (txErr) {
      db.exec('ROLLBACK');
      throw txErr;
    }

    const count = db.prepare('SELECT COUNT(*) as c FROM student_subjects WHERE subject_id = ?').get(subjectId).c;
    return res.json({ message: 'Student enrollments updated successfully.', student_count: count });
  } catch (err) {
    console.error('Update subject students error:', err);
    return res.status(500).json({ error: 'Failed to update student enrollments.' });
  }
});

module.exports = router;
