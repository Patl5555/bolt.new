
const jwt = require('jsonwebtoken');
const db = require('../config/database');
require('dotenv').config();

const protect = (req, res, next) => {
    let token;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        try {
            token = req.headers.authorization.split(' ')[1];
            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            // Attach user to the request object
            req.user = decoded;
            next();
        } catch (error) {
            console.error('Token verification failed:', error);
            res.status(401).json({ message: 'Not authorized, token failed' });
        }
    }
    if (!token) {
        res.status(401).json({ message: 'Not authorized, no token' });
    }
};

const isAdmin = (req, res, next) => {
    // We need to check the user's role from the database
    // The JWT payload should contain the user's ID
    if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Not authorized' });
    }

    const userId = req.user.id;
    db.get('SELECT * FROM admins WHERE id = ?', [userId], (err, row) => {
        if (err) {
            console.error('Database error in isAdmin middleware:', err);
            return res.status(500).json({ message: 'Server error' });
        }
        if (!row) {
            return res.status(403).json({ message: 'Access denied. Not an admin.' });
        }
        // User is an admin, proceed to the next middleware/route handler
        next();
    });
};


module.exports = { protect, isAdmin };
