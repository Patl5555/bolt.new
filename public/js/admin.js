
document.addEventListener('DOMContentLoaded', () => {
    const mainContent = document.querySelector('.admin-main-content');
    const navLinks = document.querySelectorAll('.admin-sidebar .nav-link');

    const sections = {
        dashboard: document.getElementById('dashboard'),
        students: document.getElementById('students'),
        tests: document.getElementById('tests'),
        courses: document.getElementById('courses'),
        sites: document.getElementById('sites'),
        settings: document.getElementById('settings'),
    };

    // --- Navigation ---
    const showSection = (sectionId) => {
        Object.values(sections).forEach(section => {
            if (section) section.classList.remove('active');
        });
        if (sections[sectionId]) {
            sections[sectionId].classList.add('active');
        }

        navLinks.forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('href') === `#${sectionId}`) {
                link.classList.add('active');
            }
        });
    };

    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const sectionId = link.getAttribute('href').substring(1);
            showSection(sectionId);
            loadDataForSection(sectionId);
        });
    });

    // --- Data Loading ---
    const loadDataForSection = (sectionId) => {
        switch (sectionId) {
            case 'dashboard':
                loadDashboardStats();
                break;
            case 'students':
                loadStudents();
                break;
            case 'tests':
                loadTests();
                break;
            case 'courses':
                loadCourses();
                break;
            case 'sites':
                loadSites();
                break;
        }
    };

    const loadDashboardStats = async () => {
        try {
            const stats = await window.apiRequest('GET', '/admin/stats');
            const container = document.getElementById('stat-cards-container');
            container.innerHTML = `
                <div class="stat-card"><h3>Total Students</h3><div class="stat-value">${stats.totalStudents}</div></div>
                <div class="stat-card"><h3>Total Tests</h3><div class="stat-value">${stats.totalTests}</div></div>
                <div class="stat-card"><h3>Total Courses</h3><div class="stat-value">${stats.totalCourses}</div></div>
                <div class="stat-card"><h3>Test Attempts</h3><div class="stat-value">${stats.totalTestAttempts}</div></div>
            `;
        } catch (error) { console.error('Failed to load stats', error); }
    };

    const loadStudents = async () => {
        try {
            const students = await window.apiRequest('GET', '/students');
            const table = document.getElementById('students-table');
            renderTable(table, ['ID', 'Name', 'Email', 'Plant ID', 'Attendance No.'], students.map(s => [s.id, s.full_name, s.email, s.plant_id, s.attendance_number]));
        } catch (error) { console.error('Failed to load students', error); }
    };

    const loadTests = async () => {
        try {
            const tests = await window.apiRequest('GET', '/tests');
            const table = document.getElementById('tests-table');
            renderTable(table, ['ID', 'Title', 'Duration (min)'], tests.map(t => [t.id, t.title, t.duration_minutes]));
        } catch (error) { console.error('Failed to load tests', error); }
    };

    const loadCourses = async () => {
        try {
            const courses = await window.apiRequest('GET', '/courses');
            const table = document.getElementById('courses-table');
            renderTable(table, ['ID', 'Course Name', 'Site', 'Start Date', 'End Date'], courses.map(c => [c.id, c.course_name, c.site_name, c.start_date, c.end_date]));
        } catch(error) { console.error('Failed to load courses', error); }
    };

    const loadSites = async () => {
        try {
            const sites = await window.apiRequest('GET', '/sites');
            const table = document.getElementById('sites-table');
            renderTable(table, ['ID', 'Site Name', 'Location', 'Capacity'], sites.map(s => [s.id, s.site_name, s.location, s.capacity]));
        } catch(error) { console.error('Failed to load sites', error); }
    };

    const renderTable = (tableElement, headers, data) => {
        tableElement.innerHTML = `
            <thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>
            <tbody>${data.map(row => `<tr>${row.map(cell => `<td>${cell || ''}</td>`).join('')}</tr>`).join('')}</tbody>
        `;
    };

    // --- Actions & Buttons ---
    document.getElementById('export-students-btn').addEventListener('click', () => {
        window.open('/api/admin/export/students');
    });

    document.getElementById('backup-db-btn').addEventListener('click', async () => {
        try {
            const res = await window.apiRequest('POST', '/admin/backup');
            window.showNotification(res.message, 'success');
        } catch (error) {}
    });

    // --- Modals ---
    const createTestModal = document.getElementById('create-test-modal');
    document.getElementById('create-test-btn').addEventListener('click', () => createTestModal.style.display = 'block');
    document.querySelector('.close-btn').addEventListener('click', () => createTestModal.style.display = 'none');

    // --- Initial Load ---
    const initialSection = window.location.hash ? window.location.hash.substring(1) : 'dashboard';
    showSection(initialSection);
    loadDataForSection(initialSection);
});
