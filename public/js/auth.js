document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.querySelector('#login-form form');
    const registerForm = document.querySelector('#register-form form');
    const showRegisterLink = document.getElementById('show-register');
    const showLoginLink = document.getElementById('show-login');
    const loginDiv = document.getElementById('login-form');
    const registerDiv = document.getElementById('register-form');
    const authError = document.getElementById('auth-error');

    const toggleForms = () => {
        loginDiv.style.display = loginDiv.style.display === 'none' ? 'block' : 'none';
        registerDiv.style.display = registerDiv.style.display === 'none' ? 'block' : 'none';
        authError.style.display = 'none';
    };

    showRegisterLink.addEventListener('click', toggleForms);
    showLoginLink.addEventListener('click', toggleForms);

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('login-username').value;
        const password = document.getElementById('login-password').value;
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        if (response.ok) {
            window.location.href = '/dashboard.html';
        } else {
            const data = await response.json();
            authError.textContent = data.message;
            authError.style.display = 'block';
        }
    });

    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('register-username').value;
        const password = document.getElementById('register-password').value;
        const response = await fetch('/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        if (response.ok) {
            window.location.href = '/dashboard.html';
        } else {
            const data = await response.json();
            authError.textContent = data.message;
            authError.style.display = 'block';
        }
    });

    // If user is already logged in, redirect to dashboard
    fetch('/api/session').then(res => res.json()).then(data => {
        if (data.authenticated) {
            window.location.href = '/dashboard.html';
        }
    });
});

