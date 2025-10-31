
const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { protect, isAdmin } = require('../middleware/auth');

// @route   POST /api/tests
// @desc    Create a new test
// @access  Private/Admin
router.post('/', protect, isAdmin, (req, res) => {
    const { title, description, duration_minutes, pass_threshold, show_results, questions } = req.body;

    if (!title || !duration_minutes || !questions || !Array.isArray(questions) || questions.length === 0) {
        return res.status(400).json({ message: 'Please provide all required fields for the test.' });
    }

    db.run('INSERT INTO tests (title, description, duration_minutes, pass_threshold, show_results, created_by) VALUES (?, ?, ?, ?, ?, ?)',
        [title, description, duration_minutes, pass_threshold, show_results, req.user.id],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });

            const testId = this.lastID;
            const stmt = db.prepare('INSERT INTO test_questions (test_id, question_text, question_type, options, correct_answer, points) VALUES (?, ?, ?, ?, ?, ?)');

            questions.forEach(q => {
                stmt.run(testId, q.question_text, q.question_type, JSON.stringify(q.options), q.correct_answer, q.points);
            });

            stmt.finalize(err => {
                if (err) return res.status(500).json({ error: err.message });
                res.status(201).json({ message: 'Test created successfully', testId });
            });
        }
    );
});

// @route   GET /api/tests
// @desc    Get all tests
// @access  Private
router.get('/', protect, (req, res) => {
    db.all('SELECT id, title, description, duration_minutes FROM tests', (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// @route   GET /api/tests/:id
// @desc    Get a single test with questions (without correct answers)
// @access  Private
router.get('/:id', protect, (req, res) => {
    const testId = req.params.id;
    db.get('SELECT * FROM tests WHERE id = ?', [testId], (err, test) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!test) return res.status(404).json({ message: 'Test not found' });

        db.all('SELECT id, question_text, question_type, options, points FROM test_questions WHERE test_id = ?', [testId], (err, questions) => {
            if (err) return res.status(500).json({ error: err.message });
            test.questions = questions.map(q => ({...q, options: JSON.parse(q.options)}));
            res.json(test);
        });
    });
});

// @route   POST /api/tests/:id/submit
// @desc    Submit answers for a test
// @access  Private/Student
router.post('/:id/submit', protect, (req, res) => {
    const testId = req.params.id;
    const studentId = req.user.id;
    const { answers } = req.body; // answers is an array of { question_id, answer }

    if (req.user.type !== 'student') {
        return res.status(403).json({ message: 'Only students can submit tests' });
    }

    // Check for existing attempt
    db.get('SELECT id FROM test_attempts WHERE test_id = ? AND student_id = ?', [testId, studentId], (err, existingAttempt) => {
        if (err) return res.status(500).json({ error: err.message });
        if (existingAttempt) return res.status(400).json({ message: 'You have already attempted this test.' });

        // Get correct answers from the database
        db.all('SELECT id, correct_answer, points FROM test_questions WHERE test_id = ?', [testId], (err, correctAnswers) => {
            if (err) return res.status(500).json({ error: err.message });

            let score = 0;
            const answerInserts = [];
            const studentAnswers = new Map(answers.map(a => [a.question_id, a.answer]));

            correctAnswers.forEach(q => {
                const studentAnswer = studentAnswers.get(q.id);
                const isCorrect = studentAnswer === q.correct_answer;
                if (isCorrect) {
                    score += q.points;
                }
                answerInserts.push({ question_id: q.id, answer: studentAnswer, is_correct: isCorrect });
            });

            db.get('SELECT pass_threshold FROM tests WHERE id = ?', [testId], (err, test) => {
                if (err) return res.status(500).json({ error: err.message });

                const totalPoints = correctAnswers.reduce((sum, q) => sum + q.points, 0);
                const percentage = totalPoints > 0 ? (score / totalPoints) * 100 : 0;
                const passed = percentage >= test.pass_threshold;

                db.run('INSERT INTO test_attempts (test_id, student_id, score, passed, completed_at) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)',
                    [testId, studentId, percentage, passed],
                    function(err) {
                        if (err) return res.status(500).json({ error: err.message });
                        const attemptId = this.lastID;
                        const stmt = db.prepare('INSERT INTO test_answers (attempt_id, question_id, answer, is_correct) VALUES (?, ?, ?, ?)');
                        answerInserts.forEach(a => stmt.run(attemptId, a.question_id, a.answer, a.is_correct));
                        stmt.finalize(err => {
                            if (err) return res.status(500).json({ error: err.message });
                            res.json({ message: 'Test submitted successfully', attemptId, score: percentage, passed });
                        });
                    }
                );
            });
        });
    });
});

// @route   GET /api/tests/:id/results
// @desc    Get results for a test attempt
// @access  Private
router.get('/:id/results', protect, (req, res) => {
    const testId = req.params.id;
    const studentId = req.user.type === 'student' ? req.user.id : req.query.studentId;

    if (!studentId) {
        return res.status(400).json({ message: 'Student ID is required to view results.' });
    }

    db.get('SELECT show_results FROM tests WHERE id = ?', [testId], (err, test) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!test) return res.status(404).json({ message: 'Test not found.' });

        if (!test.show_results && req.user.type !== 'admin') {
            return res.status(403).json({ message: 'Results are not available for this test.' });
        }

        db.get(`
            SELECT sa.id as attempt_id, sa.score, sa.passed, sa.completed_at, s.full_name
            FROM test_attempts sa
            JOIN students s ON s.id = sa.student_id
            WHERE sa.test_id = ? AND sa.student_id = ?
            ORDER BY sa.completed_at DESC
            LIMIT 1
        `, [testId, studentId], (err, attempt) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!attempt) return res.status(404).json({ message: 'No attempt found for this test.' });

            db.all(`
                SELECT tq.question_text, tq.options, tq.correct_answer, ta.answer, ta.is_correct
                FROM test_answers ta
                JOIN test_questions tq ON tq.id = ta.question_id
                WHERE ta.attempt_id = ?
            `, [attempt.attempt_id], (err, answers) => {
                if (err) return res.status(500).json({ error: err.message });
                attempt.answers = answers.map(a => ({...a, options: JSON.parse(a.options)}));
                res.json(attempt);
            });
        });
    });
});


module.exports = router;
