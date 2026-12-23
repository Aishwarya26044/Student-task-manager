const express = require('express');
const { db } = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { getTodayISO } = require('../utils/validators');

const router = express.Router();

// GET /api/dashboard/student
router.get('/student', authenticate, requireRole('student'), (req, res) => {
  try {
    const studentId = req.user.user_id;
    const today = getTodayISO();

    const enrolledSubjects = db.prepare(`
      SELECT COUNT(*) AS count FROM student_subjects WHERE student_id = ?
    `).get(studentId).count;

    const totalAssignments = db.prepare(`
      SELECT COUNT(*) AS count
      FROM assignments a
      INNER JOIN student_subjects ss ON ss.subject_id = a.subject_id
      WHERE ss.student_id = ?
    `).get(studentId).count;

    const submissionStats = db.prepare(`
      SELECT
        SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN status = 'Accepted' THEN 1 ELSE 0 END) AS accepted,
        SUM(CASE WHEN status = 'Declined' THEN 1 ELSE 0 END) AS declined,
        COUNT(*) AS total
      FROM submissions
      WHERE student_id = ?
    `).get(studentId);

    const upcomingDeadlines = db.prepare(`
      SELECT
        a.assignment_id,
        a.title,
        a.due_date,
        s.subject_id,
        s.subject_name,
        s.subject_code,
        sub.status AS submission_status
      FROM assignments a
      JOIN subjects s ON s.subject_id = a.subject_id
      INNER JOIN student_subjects ss ON ss.subject_id = a.subject_id AND ss.student_id = ?
      LEFT JOIN submissions sub ON sub.assignment_id = a.assignment_id AND sub.student_id = ?
      WHERE a.due_date >= ?
      ORDER BY a.due_date ASC
      LIMIT 6
    `).all(studentId, studentId, today);

    const recentSubmissions = db.prepare(`
      SELECT
        sub.submission_id,
        sub.file_name,
        sub.submitted_at,
        sub.status,
        sub.remarks,
        a.title AS assignment_title,
        s.subject_code,
        s.subject_name
      FROM submissions sub
      JOIN assignments a ON a.assignment_id = sub.assignment_id
      JOIN subjects s ON s.subject_id = a.subject_id
      WHERE sub.student_id = ?
      ORDER BY sub.submitted_at DESC
      LIMIT 5
    `).all(studentId);

    const announcements = db.prepare(`
      SELECT announcement_id, title, tag, created_at
      FROM announcements
      ORDER BY created_at DESC, announcement_id DESC
      LIMIT 6
    `).all();

    return res.json({
      stats: {
        enrolledSubjects,
        totalAssignments,
        upcomingCount: upcomingDeadlines.length,
        submittedCount: submissionStats.total || 0,
        pendingReview: submissionStats.pending || 0,
        acceptedCount: submissionStats.accepted || 0,
        declinedCount: submissionStats.declined || 0,
      },
      upcomingDeadlines,
      recentSubmissions,
      announcements,
    });
  } catch (err) {
    console.error('Student dashboard error:', err);
    return res.status(500).json({ error: 'Failed to load student dashboard.' });
  }
});

// GET /api/dashboard/admin
router.get('/admin', authenticate, requireRole('admin'), (_req, res) => {
  try {
    const today = getTodayISO();

    const totalSubjects = db.prepare('SELECT COUNT(*) AS count FROM subjects').get().count;
    const totalAssignments = db.prepare('SELECT COUNT(*) AS count FROM assignments').get().count;
    const totalStudents = db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'student'").get().count;
    const upcomingDeadlinesCount = db.prepare('SELECT COUNT(*) AS count FROM assignments WHERE due_date >= ?').get(today).count;

    const latestSubject = db.prepare('SELECT subject_name, subject_code FROM subjects ORDER BY created_at DESC, subject_id DESC LIMIT 1').get();

    const submissionCounts = db.prepare(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN status = 'Accepted' THEN 1 ELSE 0 END) AS accepted,
        SUM(CASE WHEN status = 'Declined' THEN 1 ELSE 0 END) AS declined
      FROM submissions
    `).get();

    const subjectReport = db.prepare(`
      SELECT
        s.subject_id,
        s.subject_name,
        s.subject_code,
        (SELECT COUNT(*) FROM student_subjects ss WHERE ss.subject_id = s.subject_id) AS student_count,
        (SELECT COUNT(*) FROM assignments a WHERE a.subject_id = s.subject_id) AS assignment_count,
        (SELECT COUNT(*) FROM submissions sub
          JOIN assignments a2 ON a2.assignment_id = sub.assignment_id
          WHERE a2.subject_id = s.subject_id) AS submission_count,
        (SELECT COUNT(*) FROM submissions sub
          JOIN assignments a3 ON a3.assignment_id = sub.assignment_id
          WHERE a3.subject_id = s.subject_id AND sub.status = 'Pending') AS pending_count
      FROM subjects s
      ORDER BY s.subject_name ASC
    `).all();

    const recentSubmissions = db.prepare(`
      SELECT
        sub.submission_id,
        sub.submitted_at,
        sub.status,
        sub.file_name,
        u.full_name AS student_name,
        u.roll_number AS student_roll,
        a.title AS assignment_title,
        s.subject_code
      FROM submissions sub
      JOIN users u ON u.user_id = sub.student_id
      JOIN assignments a ON a.assignment_id = sub.assignment_id
      JOIN subjects s ON s.subject_id = a.subject_id
      ORDER BY sub.submitted_at DESC, sub.submission_id DESC
      LIMIT 6
    `).all();

    const announcements = db.prepare(`
      SELECT announcement_id, title, tag, created_at
      FROM announcements
      ORDER BY created_at DESC, announcement_id DESC
      LIMIT 8
    `).all();

    return res.json({
      stats: {
        totalSubjects,
        totalAssignments,
        totalStudents,
        upcomingDeadlinesCount,
        latestSubject: latestSubject || null,
        totalSubmissions: submissionCounts.total || 0,
        pendingReviews: submissionCounts.pending || 0,
        acceptedSubmissions: submissionCounts.accepted || 0,
        declinedSubmissions: submissionCounts.declined || 0,
      },
      subjectReport,
      recentSubmissions,
      announcements,
    });
  } catch (err) {
    console.error('Admin dashboard error:', err);
    return res.status(500).json({ error: 'Failed to load admin dashboard.' });
  }
});

// POST /api/dashboard/announcements (Admin only)
router.post('/announcements', authenticate, requireRole('admin'), (req, res) => {
  try {
    const { title, tag = 'INFO' } = req.body || {};
    const cleanTitle = String(title || '').trim();
    const cleanTag = ['URGENT', 'INFO', 'ADMIN', 'NOTICE'].includes(String(tag).toUpperCase())
      ? String(tag).toUpperCase()
      : 'INFO';

    if (!cleanTitle) {
      return res.status(400).json({ error: 'Announcement text cannot be empty.' });
    }

    const result = db.prepare(`
      INSERT INTO announcements (title, tag, created_by) VALUES (?, ?, ?)
    `).run(cleanTitle, cleanTag, req.user.user_id);

    const announcement = db.prepare('SELECT * FROM announcements WHERE announcement_id = ?').get(Number(result.lastInsertRowid));
    return res.status(201).json({ announcement });
  } catch (err) {
    console.error('Create announcement error:', err);
    return res.status(500).json({ error: 'Failed to create announcement.' });
  }
});

// DELETE /api/dashboard/announcements/:id (Admin only)
router.delete('/announcements/:id', authenticate, requireRole('admin'), (req, res) => {
  try {
    const id = Number(req.params.id);
    const result = db.prepare('DELETE FROM announcements WHERE announcement_id = ?').run(id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Announcement not found.' });
    }
    return res.json({ message: 'Announcement removed.' });
  } catch (err) {
    console.error('Delete announcement error:', err);
    return res.status(500).json({ error: 'Failed to remove announcement.' });
  }
});

module.exports = router;
