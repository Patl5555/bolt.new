
const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { protect, isAdmin } = require('../middleware/auth');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

router.use(protect, isAdmin);

// @route   GET /api/admin/stats
// @desc    Get dashboard statistics
// @access  Private/Admin
router.get('/stats', (req, res) => {
    const stats = {};
    const queries = [
        "SELECT COUNT(*) as count FROM students",
        "SELECT COUNT(*) as count FROM tests",
        "SELECT COUNT(*) as count FROM courses",
        "SELECT COUNT(*) as count FROM test_attempts"
    ];

    let completed = 0;
    db.get(queries[0], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        stats.totalStudents = row.count;
        if (++completed === queries.length) res.json(stats);
    });
    db.get(queries[1], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        stats.totalTests = row.count;
        if (++completed === queries.length) res.json(stats);
    });
    db.get(queries[2], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        stats.totalCourses = row.count;
        if (++completed === queries.length) res.json(stats);
    });
    db.get(queries[3], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        stats.totalTestAttempts = row.count;
        if (++completed === queries.length) res.json(stats);
    });
});

// @route   GET /api/admin/export/students
// @desc    Export students data as CSV
// @access  Private/Admin
router.get('/export/students', (req, res) => {
    db.all('SELECT * FROM students', (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });

        const fields = ['id', 'plant_id', 'attendance_number', 'rank', 'reg_corps', 'camp_barracks', 'full_name', 'email', 'phone', 'created_at'];
        const csv = [
            fields.join(','),
            ...rows.map(row => fields.map(field => `"${row[field] || ''}"`).join(','))
        ].join('\n');

        res.header('Content-Type', 'text/csv');
        res.attachment('students.csv');
        res.send(csv);
    });
});

// @route   GET /api/admin/export/results
// @desc    Export test results as CSV
// @access  Private/Admin
router.get('/export/results', (req, res) => {
    const query = `
        SELECT s.full_name, s.email, t.title as test_title, ta.score, ta.passed, ta.completed_at
        FROM test_attempts ta
        JOIN students s ON s.id = ta.student_id
        JOIN tests t ON t.id = ta.test_id
        ORDER BY ta.completed_at DESC
    `;
    db.all(query, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });

        const fields = ['full_name', 'email', 'test_title', 'score', 'passed', 'completed_at'];
        const csv = [
            fields.join(','),
            ...rows.map(row => fields.map(field => `"${row[field] || ''}"`).join(','))
        ].join('\n');

        res.header('Content-Type', 'text/csv');
        res.attachment('test_results.csv');
        res.send(csv);
    });
});


// @route   POST /api/admin/backup
// @desc    Create a backup of the database
// @access  Private/Admin
router.post('/backup', (req, res) => {
    const dbPath = process.env.DB_PATH || './database/gfms.db';
    const backupDir = path.join(__dirname, '..', 'backups');
    if (!fs.existsSync(backupDir)) {
        fs.mkdirSync(backupDir);
    }
    const backupPath = path.join(backupDir, `gfms_backup_${Date.now()}.db`);

    // Using sqlite3 .backup command for a safe backup
    const command = `sqlite3 ${dbPath} ".backup '${backupPath}'"`;

    exec(command, (error, stdout, stderr) => {
        if (error) {
            console.error(`exec error: ${error}`);
            // Fallback to file copy if shell command fails
            fs.copyFile(dbPath, backupPath, (err) => {
                if (err) {
                    console.error('Error creating backup:', err);
                    return res.status(500).json({ message: 'Failed to create database backup' });
                }
                res.json({ message: 'Database backup created successfully', path: backupPath });
            });
            return;
        }
        res.json({ message: 'Database backup created successfully', path: backupPath });
    });
});


module.exports = router;
