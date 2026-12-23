const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const { db, uploadsDir } = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { getTodayISO } = require('../utils/validators');

const router = express.Router();

const ALLOWED_EXTS = new Set(['.pdf', '.doc', '.docx', '.txt', '.zip', '.png', '.jpg', '.jpeg', '.ppt', '.pptx', '.xlsx', '.csv']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_EXTS.has(ext) ? ext : '.bin';
    const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`;
    cb(null, unique);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTS.has(ext)) {
      return cb(new Error('Unsupported file type. Allowed: PDF, DOC, DOCX, PPT, PPTX, XLSX, CSV, TXT, ZIP, PNG, JPG.'));
    }
    cb(null, true);
  },
});

function cleanupFile(filename) {
  if (!filename) return;
  const fullPath = path.join(uploadsDir, path.basename(filename));
  if (fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // ignore cleanup errors
    }
  }
}

// GET /api/submissions
router.get('/', authenticate, (req, res) => {
  try {
    const statusFilter = String(req.query.status || '').trim();
    const subjectId = req.query.subject_id ? Number(req.query.subject_id) : null;
    const search = String(req.query.search || '').trim();
    const like = `%${search}%`;

    let query = `
      SELECT
        sub.submission_id,
        sub.assignment_id,
        sub.student_id,
        sub.file_name,
        sub.file_size,
        sub.submitted_at,
        sub.status,
        sub.remarks,
        sub.reviewed_at,
        a.title AS assignment_title,
        a.description AS assignment_description,
        a.due_date,
        s.subject_id,
        s.subject_name,
        s.subject_code,
        u.full_name AS student_name,
        u.roll_number AS student_roll,
        u.email AS student_email,
        rev.full_name AS reviewed_by_name
      FROM submissions sub
      JOIN assignments a ON a.assignment_id = sub.assignment_id
      JOIN subjects s ON s.subject_id = a.subject_id
      JOIN users u ON u.user_id = sub.student_id
      LEFT JOIN users rev ON rev.user_id = sub.reviewed_by
      WHERE 1=1
    `;
    const params = [];

    if (req.user.role === 'student') {
      query += ' AND sub.student_id = ?';
      params.push(req.user.user_id);
    }
    if (statusFilter && ['Pending', 'Accepted', 'Declined'].includes(statusFilter)) {
      query += ' AND sub.status = ?';
      params.push(statusFilter);
    }
    if (subjectId) {
      query += ' AND s.subject_id = ?';
      params.push(subjectId);
    }
    if (search) {
      query += ' AND (u.full_name LIKE ? OR u.roll_number LIKE ? OR a.title LIKE ? OR s.subject_name LIKE ? OR s.subject_code LIKE ?)';
      params.push(like, like, like, like, like);
    }

    query += ' ORDER BY sub.submitted_at DESC, sub.submission_id DESC';
    const submissions = db.prepare(query).all(...params);
    return res.json({ submissions });
  } catch (err) {
    console.error('Get submissions error:', err);
    return res.status(500).json({ error: 'Failed to load submissions.' });
  }
});

// POST /api/submissions (Student only — file upload)
router.post('/', authenticate, requireRole('student'), (req, res) => {
  upload.single('file')(req, res, (uploadErr) => {
    if (uploadErr) {
      if (uploadErr.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'File size must not exceed 10 MB.' });
      }
      return res.status(400).json({ error: uploadErr.message || 'File upload failed.' });
    }

    try {
      const assignmentId = Number(req.body.assignment_id);
      if (!req.file) {
        return res.status(400).json({ error: 'File upload is mandatory.' });
      }
      if (!assignmentId || !Number.isInteger(assignmentId)) {
        cleanupFile(req.file.filename);
        return res.status(400).json({ error: 'Invalid assignment selected.' });
      }

      const assignment = db.prepare(`
        SELECT a.*, s.subject_id
        FROM assignments a
        JOIN subjects s ON s.subject_id = a.subject_id
        WHERE a.assignment_id = ?
      `).get(assignmentId);

      if (!assignment) {
        cleanupFile(req.file.filename);
        return res.status(404).json({ error: 'Assignment not found.' });
      }

      // Ensure student is enrolled in the subject
      const enrolled = db
        .prepare('SELECT id FROM student_subjects WHERE student_id = ? AND subject_id = ?')
        .get(req.user.user_id, assignment.subject_id);
      if (!enrolled) {
        cleanupFile(req.file.filename);
        return res.status(403).json({ error: 'You are not enrolled in this subject.' });
      }

      // Prevent submission after due date
      if (assignment.due_date < getTodayISO()) {
        cleanupFile(req.file.filename);
        return res.status(400).json({ error: 'Submission deadline has passed for this assignment.' });
      }

      // Prevent duplicate submissions
      const duplicate = db
        .prepare('SELECT submission_id FROM submissions WHERE assignment_id = ? AND student_id = ?')
        .get(assignmentId, req.user.user_id);
      if (duplicate) {
        cleanupFile(req.file.filename);
        return res.status(409).json({ error: 'Duplicate submission is not allowed. You have already submitted this assignment.' });
      }

      const result = db.prepare(`
        INSERT INTO submissions (assignment_id, student_id, file_name, file_path, file_size, status, remarks)
        VALUES (?, ?, ?, ?, ?, 'Pending', '')
      `).run(
        assignmentId,
        req.user.user_id,
        path.basename(req.file.originalname),
        req.file.filename,
        req.file.size
      );

      const submission = db.prepare(`
        SELECT sub.*, a.title AS assignment_title, s.subject_name, s.subject_code
        FROM submissions sub
        JOIN assignments a ON a.assignment_id = sub.assignment_id
        JOIN subjects s ON s.subject_id = a.subject_id
        WHERE sub.submission_id = ?
      `).get(Number(result.lastInsertRowid));

      return res.status(201).json({
        message: 'Assignment submitted successfully. Status set to Pending.',
        submission,
      });
    } catch (err) {
      cleanupFile(req.file?.filename);
      console.error('Submission error:', err);
      return res.status(500).json({ error: 'Failed to submit assignment.' });
    }
  });
});

// PUT /api/submissions/:id/review (Admin only)
router.put('/:id/review', authenticate, requireRole('admin'), (req, res) => {
  try {
    const submissionId = Number(req.params.id);
    const { status, remarks = '' } = req.body || {};
    const cleanStatus = String(status || '').trim();
    const cleanRemarks = String(remarks || '').trim();

    if (!['Accepted', 'Declined', 'Pending'].includes(cleanStatus)) {
      return res.status(400).json({ error: 'Status must be Accepted, Declined, or Pending.' });
    }
    if (cleanStatus === 'Declined' && !cleanRemarks) {
      return res.status(400).json({ error: 'Remarks are mandatory when declining a submission.' });
    }

    const existing = db.prepare('SELECT submission_id FROM submissions WHERE submission_id = ?').get(submissionId);
    if (!existing) {
      return res.status(404).json({ error: 'Submission not found.' });
    }

    db.prepare(`
      UPDATE submissions
      SET status = ?,
          remarks = ?,
          reviewed_at = CURRENT_TIMESTAMP,
          reviewed_by = ?
      WHERE submission_id = ?
    `).run(cleanStatus, cleanRemarks, req.user.user_id, submissionId);

    const updated = db.prepare(`
      SELECT sub.*, a.title AS assignment_title, u.full_name AS student_name, u.roll_number AS student_roll,
             s.subject_name, s.subject_code, rev.full_name AS reviewed_by_name
      FROM submissions sub
      JOIN assignments a ON a.assignment_id = sub.assignment_id
      JOIN subjects s ON s.subject_id = a.subject_id
      JOIN users u ON u.user_id = sub.student_id
      LEFT JOIN users rev ON rev.user_id = sub.reviewed_by
      WHERE sub.submission_id = ?
    `).get(submissionId);

    return res.json({
      message: `Submission marked as ${cleanStatus}.`,
      submission: updated,
    });
  } catch (err) {
    console.error('Review submission error:', err);
    return res.status(500).json({ error: 'Failed to update submission review.' });
  }
});

// GET /api/submissions/:id/download (Owner student or Admin)
router.get('/:id/download', authenticate, (req, res) => {
  try {
    const submissionId = Number(req.params.id);
    const sub = db.prepare('SELECT * FROM submissions WHERE submission_id = ?').get(submissionId);
    if (!sub) {
      return res.status(404).json({ error: 'Submission not found.' });
    }
    if (req.user.role === 'student' && sub.student_id !== req.user.user_id) {
      return res.status(403).json({ error: 'You do not have permission to download this file.' });
    }

    const safeFileName = path.basename(sub.file_path);
    const fullPath = path.join(uploadsDir, safeFileName);
    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'Uploaded file is missing on server.' });
    }

    return res.download(fullPath, sub.file_name);
  } catch (err) {
    console.error('Download error:', err);
    return res.status(500).json({ error: 'Failed to download file.' });
  }
});

module.exports = router;
