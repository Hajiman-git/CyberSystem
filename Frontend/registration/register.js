
document.addEventListener('DOMContentLoaded', function() {
    
    const form = document.getElementById('registerForm');
    const userTypeSelect = document.getElementById('user_type');
    const innGroup = document.getElementById('innGroup');
    const companyGroup = document.getElementById('companyGroup');
    const dateInput = document.getElementById("date_of_birth");
    const passwordInput = document.getElementById('password');
    const confirmPasswordInput = document.getElementById('confirm_password');
    const phoneInput = document.getElementById('phone');
    const submitBtn = document.querySelector('.btn-submit');
    
    if (dateInput && typeof flatpickr !== 'undefined') {
        flatpickr(dateInput, {
            dateFormat: "Y-m-d",
            maxDate: "today",
            minDate: "1920-01-01",
            allowInput: true,
            placeholder: "Выберите дату",
            disableMobile: true,
            onChange: function(selectedDates, dateStr, instance) {
                if (selectedDates[0]) {
                    const age = Math.floor((new Date() - selectedDates[0]) / (365.25 * 24 * 60 * 60 * 1000));
                    if (age < 14 && age > 0) {
                        alert("Вам должно быть не менее 14 лет");
                        instance.clear();
                    }
                }
            },
            locale: {
                firstDayOfWeek: 1,
                weekdays: {
                    shorthand: ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"],
                    longhand: ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"]
                },
                months: {
                    shorthand: ["Янв", "Фев", "Мар", "Апр", "Май", "Июн", "Июл", "Авг", "Сен", "Окт", "Ноя", "Дек"],
                    longhand: ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"]
                }
            }
        });
    }
    
    function toggleExtraFields() {
        if (!userTypeSelect) return;
        
        const value = userTypeSelect.value;
        
        if (value === 'ip') {
            if (innGroup) innGroup.style.display = 'block';
            if (companyGroup) companyGroup.style.display = 'none';
        } else if (value === 'business') {
            if (innGroup) innGroup.style.display = 'block';
            if (companyGroup) companyGroup.style.display = 'block';
        } else {
            if (innGroup) innGroup.style.display = 'none';
            if (companyGroup) companyGroup.style.display = 'none';
        }
    }
    
    function checkPasswordMatch() {
        if (!passwordInput || !confirmPasswordInput) return true;
        
        if (passwordInput.value !== confirmPasswordInput.value) {
            confirmPasswordInput.style.borderColor = '#ff4444';
            return false;
        } else {
            confirmPasswordInput.style.borderColor = '#00ff88';
            return true;
        }
    }
    
    function formatPhone(phone) {
        let cleaned = phone.replace(/\D/g, '');
        if (cleaned.startsWith('7') && cleaned.length <= 11) {
            cleaned = '+' + cleaned;
        }
        let match = cleaned.match(/^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/);
        if (match) {
            return '+7 ' + match[1] + ' ' + match[2] + ' ' + match[3] + ' ' + match[4];
        }
        return phone;
    }
    
    function validatePhone() {
        if (!phoneInput) return true;
        const phoneRaw = phoneInput.value.replace(/\s/g, '');
        const phoneRegex = /^\+7[0-9]{10}$/;
        return phoneRegex.test(phoneRaw);
    }
    
    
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
    
    if (phoneInput) {
        phoneInput.addEventListener('input', function(e) {
            let oldValue = e.target.value;
            let newValue = formatPhone(oldValue);
            if (newValue !== oldValue) {
                e.target.value = newValue;
            }
        });
    }
    
    if (passwordInput && confirmPasswordInput) {
        passwordInput.addEventListener('input', checkPasswordMatch);
        confirmPasswordInput.addEventListener('input', checkPasswordMatch);
    }
    
    if (userTypeSelect) {
        userTypeSelect.addEventListener('change', toggleExtraFields);
        toggleExtraFields(); 
    }
    
    if (form) {
        form.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const password = document.getElementById('password')?.value;
            const confirmPassword = document.getElementById('confirm_password')?.value;
            
            if (password !== confirmPassword) {
                alert('Пароли не совпадают!');
                return;
            }
            
            if (password.length < 6) {
                alert('Пароль должен быть не менее 6 символов');
                return;
            }
            
            const formData = {
                user_name: document.getElementById('user_name')?.value,
                password: password,
                last_name: document.getElementById('last_name')?.value,
                first_name: document.getElementById('first_name')?.value,
                middle_name: document.getElementById('middle_name')?.value || null,
                phone: document.getElementById('phone')?.value.replace(/\s/g, ''),
                email: document.getElementById('email')?.value || null,
                user_type: document.getElementById('user_type')?.value,
                inn: document.getElementById('inn')?.value || null,
                company_name: document.getElementById('company_name')?.value || null,
                date_of_birth: document.getElementById('date_of_birth')?.value || null
            };
            
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = '<span>Регистрация...</span><span class="btn-arrow">⟳</span>';
            }
            
            try {
                const response = await fetch('/api/auth/registration', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(formData)
                });
                
                const result = await response.json();
                
                if (response.ok) {
                    alert(result.message);
                    window.location.href = '/login/login.html';
                } else {
                    alert((result.error || 'Ошибка регистрации'));
                }
            } catch (error) {
                console.error('Ошибка:', error);
                alert('Ошибка сети. Убедитесь, что сервер запущен');
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<span>Зарегистрироваться</span><span class="btn-arrow">→</span>';
                }
            }
        });
    }
    
});