
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
require('dotenv').config();

const dbPath = process.env.DB_PATH || './database/gfms.db';
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database:', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        createTables();
    }
});

const createTables = () => {
    const tables = `
        CREATE TABLE IF NOT EXISTS students (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            plant_id TEXT NOT NULL UNIQUE,
            attendance_number TEXT NOT NULL UNIQUE,
            rank TEXT,
            reg_corps TEXT,
            camp_barracks TEXT,
            full_name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            phone TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS admins (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS tests (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            description TEXT,
            duration_minutes INTEGER NOT NULL,
            pass_threshold REAL DEFAULT 70.0,
            show_results BOOLEAN DEFAULT true,
            created_by INTEGER,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (created_by) REFERENCES admins(id)
        );

        CREATE TABLE IF NOT EXISTS test_questions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            test_id INTEGER NOT NULL,
            question_text TEXT NOT NULL,
            question_type TEXT NOT NULL CHECK(question_type IN ('multiple_choice', 'single_choice')),
            options TEXT,
            correct_answer TEXT NOT NULL,
            points INTEGER DEFAULT 1,
            FOREIGN KEY (test_id) REFERENCES tests(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS test_attempts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            test_id INTEGER NOT NULL,
            student_id INTEGER NOT NULL,
            score REAL,
            passed BOOLEAN,
            started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            completed_at TIMESTAMP,
            FOREIGN KEY (test_id) REFERENCES tests(id) ON DELETE CASCADE,
            FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS test_answers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            attempt_id INTEGER NOT NULL,
            question_id INTEGER NOT NULL,
            answer TEXT,
            is_correct BOOLEAN,
            FOREIGN KEY (attempt_id) REFERENCES test_attempts(id) ON DELETE CASCADE,
            FOREIGN KEY (question_id) REFERENCES test_questions(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS training_sites (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            site_name TEXT NOT NULL UNIQUE,
            location TEXT,
            capacity INTEGER
        );

        CREATE TABLE IF NOT EXISTS courses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            course_name TEXT NOT NULL,
            site_id INTEGER,
            start_date DATE,
            end_date DATE,
            instructor TEXT,
            FOREIGN KEY (site_id) REFERENCES training_sites(id)
        );

        CREATE TABLE IF NOT EXISTS course_enrollments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            course_id INTEGER NOT NULL,
            student_id INTEGER NOT NULL,
            enrollment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
            FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
            UNIQUE(course_id, student_id)
        );
    `;

    db.exec(tables, (err) => {
        if (err) {
            console.error("Error creating tables:", err.message);
        } else {
            console.log("Tables created successfully.");
            createIndexes();
            seedAdmin();
        }
    });
};

const createIndexes = () => {
    const indexes = `
        CREATE INDEX IF NOT EXISTS idx_student_email ON students(email);
        CREATE INDEX IF NOT EXISTS idx_test_attempts_student_id ON test_attempts(student_id);
        CREATE INDEX IF NOT EXISTS idx_test_attempts_test_id ON test_attempts(test_id);
        CREATE INDEX IF NOT EXISTS idx_course_enrollments_student_id ON course_enrollments(student_id);
        CREATE INDEX IF NOT EXISTS idx_course_enrollments_course_id ON course_enrollments(course_id);
    `;
    db.exec(indexes, (err) => {
        if (err) {
            console.error("Error creating indexes:", err.message);
        } else {
            console.log("Indexes created successfully.");
        }
    });
};

const seedAdmin = () => {
    const username = 'admin';
    const email = 'admin@gfms.local';
    const password = 'admin123';

    db.get('SELECT * FROM admins WHERE username = ?', [username], (err, row) => {
        if (err) {
            return console.error('Error checking for admin:', err.message);
        }
        if (row) {
            console.log('Admin user already exists.');
            closeDatabase();
            return;
        }

        bcrypt.hash(password, 10, (err, hash) => {
            if (err) {
                return console.error('Error hashing password:', err.message);
            }
            db.run('INSERT INTO admins (username, email, password_hash) VALUES (?, ?, ?)', [username, email, hash], (err) => {
                if (err) {
                    console.error('Error seeding admin user:', err.message);
                } else {
                    console.log('Admin user seeded successfully.');
                }
                closeDatabase();
            });
        });
    });
};

const closeDatabase = () => {
    db.close((err) => {
        if (err) {
            console.error('Error closing database:', err.message);
        } else {
            console.log('Database connection closed.');
        }
    });
};
