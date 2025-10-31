
const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { protect, isAdmin } = require('../middleware/auth');

// @route   POST /api/sites
// @desc    Create a new training site
// @access  Private/Admin
router.post('/', protect, isAdmin, (req, res) => {
    const { site_name, location, capacity } = req.body;
    if (!site_name) {
        return res.status(400).json({ message: 'Site name is required.' });
    }
    db.run('INSERT INTO training_sites (site_name, location, capacity) VALUES (?, ?, ?)',
        [site_name, location, capacity],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.status(201).json({ message: 'Training site created successfully', siteId: this.lastID });
        }
    );
});

// @route   GET /api/sites
// @desc    Get all training sites
// @access  Public
router.get('/', (req, res) => {
    db.all('SELECT * FROM training_sites', (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

module.exports = router;
