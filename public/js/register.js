
document.addEventListener('DOMContentLoaded', () => {
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(registerForm);
            const data = Object.fromEntries(formData.entries());
            const spinner = document.getElementById('register-spinner');
            spinner.style.display = 'block';

            try {
                const response = await window.apiRequest('POST', '/students', data);
                window.showNotification(`Registration successful! Your attendance number is ${response.attendance_number}.`, 'success');
                setTimeout(() => {
                    window.location.href = '/index.html';
                }, 2000);
            } catch (error) {
                // Error message is shown by the global handler
            } finally {
                spinner.style.display = 'none';
            }
        });

        // Add real-time validation for email and plant_id if needed
        const emailInput = document.getElementById('email');
        const plantIdInput = document.getElementById('plant_id');

        emailInput.addEventListener('blur', async () => {
            if (!emailInput.value) return;
            try {
                const response = await window.apiRequest('POST', '/students/validate', { email: emailInput.value });
                if (response.exists) {
                    window.showNotification('This email is already registered.', 'error');
                }
            } catch(e) {}
        });

        plantIdInput.addEventListener('blur', async () => {
            if (!plantIdInput.value) return;
            try {
                const response = await window.apiRequest('POST', '/students/validate', { plant_id: plantIdInput.value });
                if (response.exists) {
                    window.showNotification('This Plant ID is already registered.', 'error');
                }
            } catch(e) {}
        });
    }
});
