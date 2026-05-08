document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('loginForm');
    const submitBtn = document.querySelector('.btn-submit');
    const modal = document.getElementById('codeModal');
    const codeLoginBtn = document.getElementById('codeLoginBtn');
    const closeModal = document.querySelector('.close-modal');
    const sendCodeBtn = document.getElementById('sendCodeBtn');
    
    let loginMethod = 'password'; 
    let tempLoginValue = '';

    document.querySelectorAll('.toggle-password').forEach(btn => {
        btn.addEventListener('click', function() {
            const targetId = this.dataset.target;
            const input = document.getElementById(targetId);
            const svg = this.querySelector('svg');
            
            if (!input) return;
            
            if (input.type === 'password') {
                input.type = 'text';
                if (svg) {
                    svg.innerHTML = `
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                        <line x1="1" y1="1" x2="23" y2="23"/>
                    `;
                }
            } else {
                input.type = 'password';
                if (svg) {
                    svg.innerHTML = `
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                        <circle cx="12" cy="12" r="3"/>
                    `;
                }
            }
        });
    });
    
    
    
    if (form) {
        form.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const login = document.getElementById('login')?.value;
            const password = document.getElementById('password')?.value;
            const rememberMe = document.getElementById('rememberMe')?.checked;
            
            if (!login || !password) {
                alert('Заполните все поля');
                return;
            }
            
            let formattedLogin = login;
            if (login.match(/^\+7[\s0-9]{10,}$/)) {
                formattedLogin = login.replace(/\s/g, '');
            }
            
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = '<span>Вход...</span><span class="btn-arrow">⟳</span>';
            }
            
            try {
                const response = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ 
                        login: formattedLogin, 
                        password,
                        rememberMe 
                    })
                });
                
                const result = await response.json();
                
                if (response.ok) {
                    if (rememberMe) {
                        localStorage.setItem('token', result.token);
                        localStorage.setItem('user', JSON.stringify(result.user));
                    } else {
                        sessionStorage.setItem('token', result.token);
                        sessionStorage.setItem('user', JSON.stringify(result.user));
                    }
                    alert(result.message);
                    window.location.href = '/index.html';
                } else {
                    alert((result.error || 'Ошибка входа'));
                }
            } catch (error) {
                alert('Ошибка сети');
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<span>Войти</span><span class="btn-arrow">→</span>';
                }
            }
        });
    }
    
    if (codeLoginBtn) {
        codeLoginBtn.addEventListener('click', () => {
            modal.style.display = 'flex';
        });
    }
    
    if (closeModal) {
        closeModal.addEventListener('click', () => {
            modal.style.display = 'none';
            document.getElementById('codeVerificationBlock').style.display = 'none';
            document.getElementById('codeLoginInput').value = '';
            document.getElementById('verificationCode').value = '';
        });
    }
    
    window.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });
    
    // Отправка кода
    if (sendCodeBtn) {
        sendCodeBtn.addEventListener('click', async () => {
            const contact = document.getElementById('codeLoginInput')?.value;
            
            if (!contact) {
                alert('Введите email или телефон');
                return;
            }
            
            sendCodeBtn.disabled = true;
            sendCodeBtn.innerHTML = '<span>Отправка...</span><span class="btn-arrow">⟳</span>';
            
            try {
                const response = await fetch('/api/auth/send-code', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ contact })
                });
                
                const result = await response.json();
                
                if (response.ok) {
                    tempLoginValue = contact;
                    alert('Код отправлен!');
                    document.getElementById('codeVerificationBlock').style.display = 'block';
                } else {
                    alert((result.error || 'Ошибка отправки кода'));
                }
            } catch (error) {
                alert('Ошибка сети');
            } finally {
                sendCodeBtn.disabled = false;
                sendCodeBtn.innerHTML = '<span>Отправить код</span><span class="btn-arrow"></span>';
            }
        });
    }
    
    const verifyCodeBtn = document.getElementById('verifyCodeBtn');
    if (verifyCodeBtn) {
        verifyCodeBtn.addEventListener('click', async () => {
            const code = document.getElementById('verificationCode')?.value;
            
            if (!code) {
                alert('Введите код');
                return;
            }
            
            verifyCodeBtn.disabled = true;
            verifyCodeBtn.innerHTML = '<span>Проверка...</span><span class="btn-arrow">⟳</span>';
            
            try {
                const response = await fetch('/api/auth/verify-code', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ contact: tempLoginValue, code })
                });
                
                const result = await response.json();
                
                if (response.ok) {
                    localStorage.setItem('token', result.token);
                    localStorage.setItem('user', JSON.stringify(result.user));
                    alert(result.message);
                    modal.style.display = 'none';
                    window.location.href = '/index.html';
                } else {
                    alert((result.error || 'Неверный код'));
                }
            } catch (error) {
                alert('Ошибка сети');
            } finally {
                verifyCodeBtn.disabled = false;
                verifyCodeBtn.innerHTML = '<span>Подтвердить</span><span class="btn-arrow">✓</span>';
            }
        });
    }
    
    const forgotLink = document.getElementById('forgotPasswordLink');
    if (forgotLink) {
        forgotLink.addEventListener('click', (e) => {
            e.preventDefault();
            alert('Функция восстановления пароля будет добавлена позже');
        });
    }
});