const express = require('express');
const { db } = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/users (Admin only)
router.get('/', authenticate, requireRole('admin'), (req, res) => {
  try {
    const roleFilter = String(req.query.role || '').trim().toLowerCase();
    const search = String(req.query.search || '').trim();
    const like = `%${search}%`;

    let query = `
      SELECT
        u.user_id,
        u.roll_number,
        u.full_name,
        u.email,
        u.role,
        u.department,
        u.designation,
        u.semester,
        u.created_at,
        (SELECT COUNT(*) FROM student_subjects ss WHERE ss.student_id = u.user_id) AS subject_count,
        (SELECT COUNT(*) FROM submissions sub WHERE sub.student_id = u.user_id) AS submission_count
      FROM users u
      WHERE 1=1
    `;
    const params = [];

    if (roleFilter === 'student' || roleFilter === 'admin') {
      query += ' AND u.role = ?';
      params.push(roleFilter);
    }
    if (search) {
      query += ' AND (u.full_name LIKE ? OR u.email LIKE ? OR COALESCE(u.roll_number, "") LIKE ?)';
      params.push(like, like, like);
    }

    query += ' ORDER BY u.role ASC, u.full_name ASC';
    const users = db.prepare(query).all(...params);
    return res.json({ users });
  } catch (err) {
    console.error('Get users error:', err);
    return res.status(500).json({ error: 'Failed to load users.' });
  }
});

// GET /api/users/:id/subjects (Admin only)
router.get('/:id/subjects', authenticate, requireRole('admin'), (req, res) => {
  try {
    const userId = Number(req.params.id);
    const user = db.prepare("SELECT user_id, full_name, roll_number, role FROM users WHERE user_id = ?").get(userId);
    if (!user || user.role !== 'student') {
      return res.status(404).json({ error: 'Student not found.' });
    }

    const subjects = db.prepare(`
      SELECT
        s.subject_id,
        s.subject_name,
        s.subject_code,
        CASE WHEN ss.id IS NOT NULL THEN 1 ELSE 0 END AS enrolled
      FROM subjects s
      LEFT JOIN student_subjects ss
        ON ss.subject_id = s.subject_id AND ss.student_id = ?
      ORDER BY s.subject_name ASC
    `).all(userId);

    return res.json({ student: user, subjects });
  } catch (err) {
    console.error('Get student subjects error:', err);
    return res.status(500).json({ error: 'Failed to load student subjects.' });
  }
});

// PUT /api/users/:id/subjects (Admin only)
router.put('/:id/subjects', authenticate, requireRole('admin'), (req, res) => {
  try {
    const userId = Number(req.params.id);
    const { subject_ids } = req.body || {};

    const user = db.prepare("SELECT user_id, role FROM users WHERE user_id = ?").get(userId);
    if (!user || user.role !== 'student') {
      return res.status(404).json({ error: 'Student not found.' });
    }
    if (!Array.isArray(subject_ids)) {
      return res.status(400).json({ error: 'subject_ids must be an array.' });
    }

    const validIds = [...new Set(subject_ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))];

    db.exec('BEGIN TRANSACTION');
    try {
      db.prepare('DELETE FROM student_subjects WHERE student_id = ?').run(userId);
      const insert = db.prepare('INSERT OR IGNORE INTO student_subjects (student_id, subject_id) VALUES (?, ?)');
      const checkSubject = db.prepare('SELECT subject_id FROM subjects WHERE subject_id = ?');
      for (const sid of validIds) {
        if (checkSubject.get(sid)) {
          insert.run(userId, sid);
        }
      }
      db.exec('COMMIT');
    } catch (txErr) {
      db.exec('ROLLBACK');
      throw txErr;
    }

    const count = db.prepare('SELECT COUNT(*) AS c FROM student_subjects WHERE student_id = ?').get(userId).c;
    return res.json({ message: 'Student subjects updated successfully.', subject_count: count });
  } catch (err) {
    console.error('Update student subjects error:', err);
    return res.status(500).json({ error: 'Failed to update student subjects.' });
  }
});

// DELETE /api/users/:id (Admin only)
router.delete('/:id', authenticate, requireRole('admin'), (req, res) => {
  try {
    const userId = Number(req.params.id);
    if (userId === req.user.user_id) {
      return res.status(400).json({ error: 'You cannot delete your own admin account.' });
    }
    const result = db.prepare('DELETE FROM users WHERE user_id = ?').run(userId);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }
    return res.json({ message: 'User removed successfully.' });
  } catch (err) {
    console.error('Delete user error:', err);
    return res.status(500).json({ error: 'Failed to delete user.' });
  }
});

module.exports = router;
