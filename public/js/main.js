
document.addEventListener('DOMContentLoaded', () => {
    const themeToggleButton = document.getElementById('theme-toggle-btn');
    const notificationEl = document.getElementById('notification');
    let user = null;

    // --- Theme Management ---
    const currentTheme = localStorage.getItem('theme') || 'light';
    document.body.classList.add(`${currentTheme}-theme`);
    if (themeToggleButton) {
        themeToggleButton.textContent = currentTheme === 'light' ? '🌙' : '☀️';
    }

    if (themeToggleButton) {
        themeToggleButton.addEventListener('click', () => {
            let theme = document.body.classList.contains('light-theme') ? 'dark' : 'light';
            localStorage.setItem('theme', theme);
            document.body.classList.remove('light-theme', 'dark-theme');
            document.body.classList.add(`${theme}-theme`);
            themeToggleButton.textContent = theme === 'light' ? '🌙' : '☀️';
        });
    }

    // --- API Helper ---
    const apiRequest = async (method, url, data = null, headers = {}) => {
        try {
            const token = localStorage.getItem('token');
            if (token) {
                headers['Authorization'] = `Bearer ${token}`;
            }
            if (data && !(data instanceof FormData)) {
                headers['Content-Type'] = 'application/json';
            }

            const config = {
                method,
                headers,
                body: data ? (data instanceof FormData ? data : JSON.stringify(data)) : null
            };

            const response = await fetch(`/api${url}`, config);

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'An error occurred');
            }

            const contentType = response.headers.get("content-type");
            if (contentType && contentType.indexOf("application/json") !== -1) {
                return response.json();
            } else {
                return response.text();
            }
        } catch (error) {
            console.error('API Request Error:', error);
            showNotification(error.message, 'error');
            throw error;
        }
    };

    // --- Notifications ---
    window.showNotification = (message, type = 'success') => {
        if (!notificationEl) return;
        notificationEl.textContent = message;
        notificationEl.className = `notification ${type}`;
        notificationEl.style.display = 'block';
        setTimeout(() => {
            notificationEl.style.display = 'none';
        }, 3000);
    };

    // --- Authentication & UI Updates ---
    const checkLoginStatus = () => {
        const token = localStorage.getItem('token');
        if (token) {
            try {
                user = JSON.parse(atob(token.split('.')[1]));
                updateUIForLoggedInUser();
            } catch (e) {
                console.error('Invalid token:', e);
                logout();
            }
        } else {
            updateUIForLoggedOutUser();
        }
    };

    const updateUIForLoggedInUser = () => {
        const loginSection = document.getElementById('login-section');
        const dashboardSection = document.getElementById('dashboard-section');
        const adminLink = document.getElementById('admin-link');
        const userNameEl = document.getElementById('user-name');

        if (loginSection) loginSection.style.display = 'none';

        if (dashboardSection) {
            dashboardSection.style.display = 'block';
            if (userNameEl) userNameEl.textContent = user.type === 'admin' ? user.username : user.name;
            if (user.type === 'student') {
                loadStudentTests();
            }
        }

        if (adminLink && user.type === 'admin') {
            adminLink.style.display = 'inline';
        }

        const logoutBtn = document.getElementById('logout-btn');
        if(logoutBtn) logoutBtn.addEventListener('click', logout);
    };

    const updateUIForLoggedOutUser = () => {
        const loginSection = document.getElementById('login-section');
        const dashboardSection = document.getElementById('dashboard-section');
        if (loginSection) loginSection.style.display = 'block';
        if (dashboardSection) dashboardSection.style.display = 'none';
    };

    function logout() {
        localStorage.removeItem('token');
        user = null;
        window.location.href = '/index.html';
    }

    async function loadStudentTests() {
        try {
            const tests = await apiRequest('GET', '/tests');
            const testList = document.getElementById('test-list');
            if (tests.length > 0) {
                testList.innerHTML = tests.map(test => `
                    <div class="test-item">
                        <h3>${test.title}</h3>
                        <p>${test.description}</p>
                        <a href="/test.html?testId=${test.id}" class="btn">Start Test</a>
                    </div>
                `).join('');
            } else {
                testList.innerHTML = '<p>No tests available at the moment.</p>';
            }
        } catch (error) {
            console.error('Failed to load tests', error);
        }
    }

    // --- Login Form ---
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = loginForm.username.value;
            const password = loginForm.password.value;
            const spinner = document.getElementById('login-spinner');
            spinner.style.display = 'block';
            try {
                const data = await apiRequest('POST', '/auth/login', { username, password });
                localStorage.setItem('token', data.token);
                checkLoginStatus();
            } catch (error) {
                // error is already logged and displayed by apiRequest
            } finally {
                spinner.style.display = 'none';
            }
        });
    }

    // Initial check
    checkLoginStatus();

    // Make apiRequest globally available for other scripts
    window.apiRequest = apiRequest;
});
