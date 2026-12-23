const express = require('express');
const { db } = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { isValidISODate, isFutureDate, getTodayISO } = require('../utils/validators');

const router = express.Router();

// GET /api/assignments
router.get('/', authenticate, (req, res) => {
  try {
    const subjectId = req.query.subject_id ? Number(req.query.subject_id) : null;
    const search = String(req.query.search || '').trim();
    const like = `%${search}%`;
    const today = getTodayISO();

    if (req.user.role === 'admin') {
      let query = `
        SELECT
          a.assignment_id,
          a.subject_id,
          a.title,
          a.description,
          a.due_date,
          a.created_at,
          s.subject_name,
          s.subject_code,
          (SELECT COUNT(*) FROM submissions sub WHERE sub.assignment_id = a.assignment_id) AS submission_count,
          (SELECT COUNT(*) FROM submissions sub WHERE sub.assignment_id = a.assignment_id AND sub.status = 'Pending') AS pending_count,
          (SELECT COUNT(*) FROM student_subjects ss WHERE ss.subject_id = a.subject_id) AS enrolled_count
        FROM assignments a
        JOIN subjects s ON s.subject_id = a.subject_id
        WHERE (? = '' OR a.title LIKE ? OR a.description LIKE ? OR s.subject_name LIKE ? OR s.subject_code LIKE ?)
      `;
      const params = [search, like, like, like, like];
      if (subjectId) {
        query += ' AND a.subject_id = ?';
        params.push(subjectId);
      }
      query += ' ORDER BY a.due_date ASC, a.assignment_id DESC';

      const assignments = db.prepare(query).all(...params).map((row) => ({
        ...row,
        is_overdue: row.due_date < today,
      }));
      return res.json({ assignments });
    }

    // Student view: strictly assignments from enrolled subjects + own submission info
    let query = `
      SELECT
        a.assignment_id,
        a.subject_id,
        a.title,
        a.description,
        a.due_date,
        a.created_at,
        s.subject_name,
        s.subject_code,
        sub.submission_id,
        sub.file_name,
        sub.file_size,
        sub.submitted_at,
        sub.status AS submission_status,
        sub.remarks
      FROM assignments a
      JOIN subjects s ON s.subject_id = a.subject_id
      INNER JOIN student_subjects ss ON ss.subject_id = a.subject_id AND ss.student_id = ?
      LEFT JOIN submissions sub ON sub.assignment_id = a.assignment_id AND sub.student_id = ?
      WHERE (? = '' OR a.title LIKE ? OR a.description LIKE ? OR s.subject_name LIKE ? OR s.subject_code LIKE ?)
    `;
    const params = [req.user.user_id, req.user.user_id, search, like, like, like, like];
    if (subjectId) {
      query += ' AND a.subject_id = ?';
      params.push(subjectId);
    }
    query += ' ORDER BY a.due_date ASC, a.assignment_id DESC';

    const assignments = db.prepare(query).all(...params).map((row) => ({
      ...row,
      is_overdue: row.due_date < today,
      can_submit: !row.submission_id && row.due_date >= today,
    }));

    return res.json({ assignments });
  } catch (err) {
    console.error('Get assignments error:', err);
    return res.status(500).json({ error: 'Failed to load assignments.' });
  }
});

// POST /api/assignments (Admin only)
router.post('/', authenticate, requireRole('admin'), (req, res) => {
  try {
    const { subject_id, title, description, due_date } = req.body || {};
    const sid = Number(subject_id);
    const cleanTitle = String(title || '').trim();
    const cleanDesc = String(description || '').trim();
    const cleanDue = String(due_date || '').trim();

    if (!sid || !Number.isInteger(sid)) {
      return res.status(400).json({ error: 'Please select a valid subject.' });
    }
    const subject = db.prepare('SELECT subject_id FROM subjects WHERE subject_id = ?').get(sid);
    if (!subject) {
      return res.status(404).json({ error: 'Selected subject does not exist.' });
    }
    if (!cleanTitle) {
      return res.status(400).json({ error: 'Assignment title is mandatory.' });
    }
    if (!cleanDesc) {
      return res.status(400).json({ error: 'Assignment description is mandatory.' });
    }
    if (!isValidISODate(cleanDue)) {
      return res.status(400).json({ error: 'Please provide a valid due date.' });
    }
    if (!isFutureDate(cleanDue)) {
      return res.status(400).json({ error: 'Due date must be a future date.' });
    }

    const result = db.prepare(`
      INSERT INTO assignments (subject_id, title, description, due_date, created_by)
      VALUES (?, ?, ?, ?, ?)
    `).run(sid, cleanTitle, cleanDesc, cleanDue, req.user.user_id);

    const assignment = db.prepare(`
      SELECT a.*, s.subject_name, s.subject_code, 0 AS submission_count, 0 AS pending_count
      FROM assignments a
      JOIN subjects s ON s.subject_id = a.subject_id
      WHERE a.assignment_id = ?
    `).get(Number(result.lastInsertRowid));

    return res.status(201).json({ message: 'Assignment created successfully.', assignment });
  } catch (err) {
    console.error('Create assignment error:', err);
    return res.status(500).json({ error: 'Failed to create assignment.' });
  }
});

// PUT /api/assignments/:id (Admin only)
router.put('/:id', authenticate, requireRole('admin'), (req, res) => {
  try {
    const assignmentId = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM assignments WHERE assignment_id = ?').get(assignmentId);
    if (!existing) {
      return res.status(404).json({ error: 'Assignment not found.' });
    }

    const { subject_id, title, description, due_date } = req.body || {};
    const sid = Number(subject_id ?? existing.subject_id);
    const cleanTitle = String(title ?? existing.title).trim();
    const cleanDesc = String(description ?? existing.description).trim();
    const cleanDue = String(due_date ?? existing.due_date).trim();

    const subject = db.prepare('SELECT subject_id FROM subjects WHERE subject_id = ?').get(sid);
    if (!subject) {
      return res.status(404).json({ error: 'Selected subject does not exist.' });
    }
    if (!cleanTitle) {
      return res.status(400).json({ error: 'Assignment title is mandatory.' });
    }
    if (!cleanDesc) {
      return res.status(400).json({ error: 'Assignment description is mandatory.' });
    }
    if (!isValidISODate(cleanDue)) {
      return res.status(400).json({ error: 'Please provide a valid due date.' });
    }
    // Enforce future date whenever the due date is changed
    if (cleanDue !== existing.due_date && !isFutureDate(cleanDue)) {
      return res.status(400).json({ error: 'Due date must be a future date.' });
    }

    db.prepare(`
      UPDATE assignments
      SET subject_id = ?, title = ?, description = ?, due_date = ?
      WHERE assignment_id = ?
    `).run(sid, cleanTitle, cleanDesc, cleanDue, assignmentId);

    const assignment = db.prepare(`
      SELECT a.*, s.subject_name, s.subject_code,
        (SELECT COUNT(*) FROM submissions sub WHERE sub.assignment_id = a.assignment_id) AS submission_count,
        (SELECT COUNT(*) FROM submissions sub WHERE sub.assignment_id = a.assignment_id AND sub.status = 'Pending') AS pending_count
      FROM assignments a
      JOIN subjects s ON s.subject_id = a.subject_id
      WHERE a.assignment_id = ?
    `).get(assignmentId);

    return res.json({ message: 'Assignment updated successfully.', assignment });
  } catch (err) {
    console.error('Update assignment error:', err);
    return res.status(500).json({ error: 'Failed to update assignment.' });
  }
});

// DELETE /api/assignments/:id (Admin only)
router.delete('/:id', authenticate, requireRole('admin'), (req, res) => {
  try {
    const assignmentId = Number(req.params.id);
    const result = db.prepare('DELETE FROM assignments WHERE assignment_id = ?').run(assignmentId);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Assignment not found.' });
    }
    return res.json({ message: 'Assignment deleted successfully.' });
  } catch (err) {
    console.error('Delete assignment error:', err);
    return res.status(500).json({ error: 'Failed to delete assignment.' });
  }
});

module.exports = router;
