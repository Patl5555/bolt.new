
const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { protect, isAdmin } = require('../middleware/auth');

// @route   GET /api/students
// @desc    Get all students
// @access  Private/Admin
router.get('/', protect, isAdmin, (req, res) => {
    db.all('SELECT * FROM students', [], (err, rows) => {
        if (err) {
            console.error(err.message);
            return res.status(500).send('Server error');
        }
        res.json(rows);
    });
});

// @route   POST /api/students
// @desc    Register a new student
// @access  Public
router.post('/', (req, res) => {
    const { plant_id, rank, reg_corps, camp_barracks, full_name, email, phone } = req.body;

    if (!plant_id || !full_name || !email) {
        return res.status(400).json({ msg: 'Please provide all required fields' });
    }

    // Generate attendance number
    const getNextIdQuery = `SELECT COUNT(*) as count FROM students`;
    db.get(getNextIdQuery, [], (err, row) => {
        if (err) {
            console.error(err.message);
            return res.status(500).send('Server error');
        }
        const nextId = row.count + 1;
        const attendance_number = `${plant_id}STD${nextId.toString().padStart(4, '0')}`;

        const stmt = db.prepare('INSERT INTO students (plant_id, attendance_number, rank, reg_corps, camp_barracks, full_name, email, phone) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
        stmt.run(plant_id, attendance_number, rank, reg_corps, camp_barracks, full_name, email, phone, function(err) {
            if (err) {
                console.error(err.message);
                // Check for unique constraint violation
                if (err.message.includes('UNIQUE constraint failed')) {
                    return res.status(400).json({ msg: 'Student with this Plant ID, Attendance Number, or Email already exists.' });
                }
                return res.status(500).send('Server error');
            }
            res.status(201).json({ id: this.lastID, attendance_number });
        });
        stmt.finalize();
    });
});


// @route   GET /api/students/:id
// @desc    Get a single student
// @access  Private
router.get('/:id', protect, (req, res) => {
    // Admins or the student themselves can access the profile
    const studentId = parseInt(req.params.id, 10);

    // Check if the user is an admin
    db.get('SELECT id FROM admins WHERE id = ?', [req.user.id], (err, admin) => {
        if (err) {
            console.error(err.message);
            return res.status(500).send('Server error');
        }

        const isUserAdmin = !!admin;
        const isOwner = req.user.id === studentId && req.user.type === 'student';

        if (!isUserAdmin && !isOwner) {
            return res.status(403).json({ message: 'Access denied' });
        }

        db.get('SELECT * FROM students WHERE id = ?', [studentId], (err, row) => {
            if (err) {
                console.error(err.message);
                return res.status(500).send('Server error');
            }
            if (!row) {
                return res.status(404).json({ msg: 'Student not found' });
            }
            res.json(row);
        });
    });
});

// @route   POST /api/students/validate
// @desc    Validate student details (e.g., check if email exists)
// @access  Public
router.post('/validate', (req, res) => {
    const { email, plant_id } = req.body;

    if (email) {
        db.get('SELECT id FROM students WHERE email = ?', [email], (err, row) => {
            if (err) return res.status(500).send('Server error');
            if (row) return res.json({ exists: true, field: 'email' });
            checkPlantId();
        });
    } else {
        checkPlantId();
    }

    function checkPlantId() {
        if (plant_id) {
            db.get('SELECT id FROM students WHERE plant_id = ?', [plant_id], (err, row) => {
                if (err) return res.status(500).send('Server error');
                if (row) return res.json({ exists: true, field: 'plant_id' });
                res.json({ exists: false });
            });
        } else {
            res.json({ exists: false });
        }
    }
});

module.exports = router;
