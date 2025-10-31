
const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { protect, isAdmin } = require('../middleware/auth');

// @route   POST /api/courses
// @desc    Create a new course
// @access  Private/Admin
router.post('/', protect, isAdmin, (req, res) => {
    const { course_name, site_id, start_date, end_date, instructor } = req.body;
    if (!course_name || !site_id || !start_date || !end_date) {
        return res.status(400).json({ message: 'Please provide all required fields for the course.' });
    }
    db.run('INSERT INTO courses (course_name, site_id, start_date, end_date, instructor) VALUES (?, ?, ?, ?, ?)',
        [course_name, site_id, start_date, end_date, instructor],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.status(201).json({ message: 'Course created successfully', courseId: this.lastID });
        }
    );
});

// @route   GET /api/courses
// @desc    Get all courses
// @access  Public
router.get('/', (req, res) => {
    const query = `
        SELECT c.id, c.course_name, ts.site_name, c.start_date, c.end_date, c.instructor
        FROM courses c
        LEFT JOIN training_sites ts ON c.site_id = ts.id
    `;
    db.all(query, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// @route   POST /api/courses/:id/enroll
// @desc    Enroll a student in a course
// @access  Private/Student
router.post('/:id/enroll', protect, (req, res) => {
    const courseId = req.params.id;
    const studentId = req.user.id;

    if (req.user.type !== 'student') {
        return res.status(403).json({ message: 'Only students can enroll in courses' });
    }

    db.run('INSERT INTO course_enrollments (course_id, student_id) VALUES (?, ?)',
        [courseId, studentId],
        function (err) {
            if (err) {
                if (err.message.includes('UNIQUE constraint failed')) {
                    return res.status(400).json({ message: 'You are already enrolled in this course.' });
                }
                return res.status(500).json({ error: err.message });
            }
            res.status(201).json({ message: 'Enrolled in course successfully', enrollmentId: this.lastID });
        }
    );
});

module.exports = router;
