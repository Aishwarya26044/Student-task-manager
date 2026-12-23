const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../db');
const { signToken, authenticate } = require('../middleware/auth');
const { isValidEmail, isValidFullName, sanitizeUser } = require('../utils/validators');

const router = express.Router();

// POST /api/auth/register
router.post('/register', (req, res) => {
  try {
    const {
      full_name,
      email,
      roll_number,
      password,
      confirm_password,
      role = 'student',
      department = '',
      designation = '',
      semester = '',
    } = req.body || {};

    const cleanRole = String(role).toLowerCase() === 'admin' ? 'admin' : 'student';
    const cleanName = String(full_name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanRoll = roll_number != null ? String(roll_number).trim() : '';

    if (!isValidFullName(cleanName)) {
      return res.status(400).json({ error: 'Full name must contain only alphabets and spaces.' });
    }
    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (cleanRole === 'student' && !cleanRoll) {
      return res.status(400).json({ error: 'Roll number is mandatory for students.' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }
    if (confirm_password !== undefined && password !== confirm_password) {
      return res.status(400).json({ error: 'Password and confirm password must match.' });
    }

    const existingEmail = db.prepare('SELECT user_id FROM users WHERE email = ?').get(cleanEmail);
    if (existingEmail) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    if (cleanRoll) {
      const existingRoll = db.prepare('SELECT user_id FROM users WHERE roll_number = ?').get(cleanRoll);
      if (existingRoll) {
        return res.status(409).json({ error: 'This roll number is already registered.' });
      }
    }

    const hashedPassword = bcrypt.hashSync(String(password), 10);
    const result = db.prepare(`
      INSERT INTO users (roll_number, full_name, email, password, role, department, designation, semester)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      cleanRoll || null,
      cleanName,
      cleanEmail,
      hashedPassword,
      cleanRole,
      String(department || '').trim(),
      cleanRole === 'admin' ? String(designation || '').trim() : '',
      cleanRole === 'student' ? String(semester || '').trim() : ''
    );

    const newUser = db.prepare('SELECT * FROM users WHERE user_id = ?').get(Number(result.lastInsertRowid));
    return res.status(201).json({
      message: 'Registration successful. Please log in with your credentials.',
      user: sanitizeUser(newUser),
    });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Unable to complete registration. Please try again.' });
  }
});

// POST /api/auth/login
router.post('/login', (req, res) => {
  try {
    const { email, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (!password || String(password).trim() === '') {
      return res.status(400).json({ error: 'Password field cannot be empty.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
    if (!user || !bcrypt.compareSync(String(password), user.password)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(user);
    return res.json({
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Unable to log in right now. Please try again.' });
  }
});

// GET /api/auth/me
router.get('/me', authenticate, (req, res) => {
  return res.json({ user: req.user });
});

// PUT /api/auth/profile
router.put('/profile', authenticate, (req, res) => {
  try {
    const {
      full_name,
      email,
      roll_number,
      department,
      designation,
      semester,
      current_password,
      new_password,
      confirm_password,
    } = req.body || {};

    const cleanName = String(full_name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (!isValidFullName(cleanName)) {
      return res.status(400).json({ error: 'Full name must contain only alphabets and spaces.' });
    }
    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const emailConflict = db
      .prepare('SELECT user_id FROM users WHERE email = ? AND user_id != ?')
      .get(cleanEmail, req.user.user_id);
    if (emailConflict) {
      return res.status(409).json({ error: 'This email is already in use by another account.' });
    }

    let cleanRoll = req.user.roll_number;
    if (req.user.role === 'student') {
      cleanRoll = roll_number !== undefined ? String(roll_number).trim() : req.user.roll_number;
      if (!cleanRoll) {
        return res.status(400).json({ error: 'Roll number is mandatory for students.' });
      }
      const rollConflict = db
        .prepare('SELECT user_id FROM users WHERE roll_number = ? AND user_id != ?')
        .get(cleanRoll, req.user.user_id);
      if (rollConflict) {
        return res.status(409).json({ error: 'This roll number is already in use.' });
      }
    } else if (roll_number !== undefined) {
      cleanRoll = String(roll_number).trim() || null;
    }

    const fullUser = db.prepare('SELECT * FROM users WHERE user_id = ?').get(req.user.user_id);
    let updatedPasswordHash = fullUser.password;

    if (new_password && String(new_password).length > 0) {
      if (!current_password) {
        return res.status(400).json({ error: 'Current password is required to change your password.' });
      }
      if (!bcrypt.compareSync(String(current_password), fullUser.password)) {
        return res.status(400).json({ error: 'Current password is incorrect.' });
      }
      if (String(new_password).length < 6) {
        return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
      }
      if (new_password !== confirm_password) {
        return res.status(400).json({ error: 'New password and confirm password must match.' });
      }
      updatedPasswordHash = bcrypt.hashSync(String(new_password), 10);
    }

    db.prepare(`
      UPDATE users
      SET full_name = ?,
          email = ?,
          roll_number = ?,
          department = ?,
          designation = ?,
          semester = ?,
          password = ?
      WHERE user_id = ?
    `).run(
      cleanName,
      cleanEmail,
      cleanRoll,
      department !== undefined ? String(department).trim() : fullUser.department,
      req.user.role === 'admin'
        ? (designation !== undefined ? String(designation).trim() : fullUser.designation)
        : '',
      req.user.role === 'student'
        ? (semester !== undefined ? String(semester).trim() : fullUser.semester)
        : '',
      updatedPasswordHash,
      req.user.user_id
    );

    const updated = db.prepare('SELECT * FROM users WHERE user_id = ?').get(req.user.user_id);
    return res.json({
      message: 'Profile details updated successfully.',
      user: sanitizeUser(updated),
    });
  } catch (err) {
    console.error('Profile update error:', err);
    return res.status(500).json({ error: 'Unable to update profile.' });
  }
});

module.exports = router;
