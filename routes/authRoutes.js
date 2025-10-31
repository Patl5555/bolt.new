
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/database');
require('dotenv').config();

// @route   POST /api/auth/register
// @desc    Register a new admin
// @access  Public (for now, should be protected in a real app)
router.post('/register', (req, res) => {
    const { username, password, email } = req.body;

    if (!username || !password || !email) {
        return res.status(400).json({ msg: 'Please enter all fields' });
    }

    db.get('SELECT * FROM admins WHERE username = ? OR email = ?', [username, email], (err, row) => {
        if (err) {
            console.error(err.message);
            return res.status(500).send('Server error');
        }
        if (row) {
            return res.status(400).json({ msg: 'User already exists' });
        }

        bcrypt.hash(password, 10, (err, hash) => {
            if (err) throw err;
            const stmt = db.prepare('INSERT INTO admins (username, password_hash, email) VALUES (?, ?, ?)');
            stmt.run(username, hash, email, function(err) {
                if (err) {
                    console.error(err.message);
                    return res.status(500).send('Server error');
                }
                const newAdminId = this.lastID;
                const token = jwt.sign({ id: newAdminId, type: 'admin' }, process.env.JWT_SECRET, {
                    expiresIn: process.env.JWT_EXPIRES_IN,
                });
                res.json({
                    token,
                    user: { id: newAdminId, username, email, type: 'admin' }
                });
            });
            stmt.finalize();
        });
    });
});

// @route   POST /api/auth/login
// @desc    Authenticate user (admin or student) and get token
// @access  Public
router.post('/login', (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ msg: 'Please provide username and password' });
    }

    // Check admins table first
    db.get('SELECT * FROM admins WHERE username = ?', [username], (err, admin) => {
        if (err) {
            console.error(err.message);
            return res.status(500).send('Server error');
        }

        if (admin) {
            bcrypt.compare(password, admin.password_hash, (err, isMatch) => {
                if (err) throw err;
                if (!isMatch) {
                    return res.status(400).json({ msg: 'Invalid credentials' });
                }
                const token = jwt.sign({ id: admin.id, type: 'admin' }, process.env.JWT_SECRET, {
                    expiresIn: process.env.JWT_EXPIRES_IN,
                });
                return res.json({
                    token,
                    user: { id: admin.id, username: admin.username, type: 'admin' }
                });
            });
        } else {
            // If not an admin, check students table (using email as username for students)
            db.get('SELECT * FROM students WHERE email = ?', [username], (err, student) => {
                if (err) {
                    console.error(err.message);
                    return res.status(500).send('Server error');
                }
                if (!student) {
                    return res.status(400).json({ msg: 'Invalid credentials' });
                }

                // Students don't have passwords in the schema, so we'll assume login is just by email
                // This is not secure, but follows the schema. In a real app, students would have passwords.
                const token = jwt.sign({ id: student.id, type: 'student' }, process.env.JWT_SECRET, {
                    expiresIn: process.env.JWT_EXPIRES_IN,
                });

                res.json({
                    token,
                    user: { id: student.id, name: student.full_name, email: student.email, type: 'student' }
                });
            });
        }
    });
});


module.exports = router;
