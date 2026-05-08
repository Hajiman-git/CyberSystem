const express = require('express');
const router = express.Router();
const pool = require('../db');

router.post('/registration', async (req, res) => {
    try {
        const {
            user_name,
            password,
            last_name,
            first_name,
            middle_name,
            phone,
            email,
            user_type,
            inn,
            company_name,
            date_of_birth
        } = req.body;

        if (!user_name || !password || !last_name || !first_name || !phone) {
            return res.status(400).json({ 
                error: 'Заполните все обязательные поля' 
            });
        }

        if (password.length < 6) {
            return res.status(400).json({ 
                error: 'Пароль должен быть не менее 6 символов' 
            });
        }

        const password_hash = password;

        const result = await pool.query(
            `INSERT INTO users (
                user_name, password_hash, last_name, first_name, middle_name,
                phone, email, user_type, inn, company_name, date_of_birth
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
            RETURNING id, user_name, email, phone, user_type`,
            [
                user_name, password_hash, last_name, first_name, middle_name || null,
                phone, email || null, user_type || 'individual', inn || null, 
                company_name || null, date_of_birth || null
            ]
        );

        res.status(201).json({
            success: true,
            message: 'Регистрация прошла успешно!',
            user: result.rows[0]
        });

    } catch (error) {
        console.error('Ошибка регистрации:', error);
        
        if (error.code === '23505') {
            if (error.constraint === 'users_user_name_key') {
                return res.status(400).json({ error: 'Пользователь с таким логином уже существует' });
            }
            if (error.constraint === 'users_phone_key') {
                return res.status(400).json({ error: 'Пользователь с таким телефоном уже существует' });
            }
            if (error.constraint === 'users_email_key') {
                return res.status(400).json({ error: 'Пользователь с таким email уже существует' });
            }
        }
        
        res.status(500).json({ 
            error: 'Ошибка сервера. Попробуйте позже.' 
        });
    }
});

router.post('/login', async (req, res) => {
    try {
        let { login, password, rememberMe } = req.body;

        if (!login || !password) {
            return res.status(400).json({ error: 'Введите логин/email/телефон и пароль' });
        }

        let cleanLogin = login;
        if (login.match(/^\+7[\s0-9]{10,}$/)) {
            cleanLogin = login.replace(/\s/g, '');
        }

        const result = await pool.query(
            `SELECT id, user_name, email, phone, password_hash, user_type, is_verified
             FROM users 
             WHERE user_name = $1 OR email = $1 OR phone = $1
             AND is_deleted = false`,
            [cleanLogin]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Неверный логин/email/телефон или пароль' });
        }

        const user = result.rows[0];

        if (user.password_hash !== password) {
            return res.status(401).json({ error: 'Неверный логин/email/телефон или пароль' });
        }

        const expiresIn = rememberMe ? '30d' : '1d';
        const token = Buffer.from(`${user.id}:${Date.now()}:${expiresIn}`).toString('base64');

        res.json({
            success: true,
            message: 'Вход выполнен успешно',
            token: token,
            user: {
                id: user.id,
                user_name: user.user_name,
                email: user.email,
                phone: user.phone,
                user_type: user.user_type,
                is_verified: user.is_verified
            }
        });

    } catch (error) {
        console.error('Ошибка входа:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

router.post('/send-code', async (req, res) => {
    try {
        const { contact } = req.body;
        
        if (!contact) {
            return res.status(400).json({ error: 'Введите email или телефон' });
        }
        
        const code = Math.floor(100000 + Math.random() * 900000).toString();
        
        await pool.query(
            `INSERT INTO verification_codes (contact, code, expires_at)
             VALUES ($1, $2, NOW() + INTERVAL '5 minutes')
             ON CONFLICT (contact) DO UPDATE 
             SET code = $2, expires_at = NOW() + INTERVAL '5 minutes'`,
            [contact, code]
        );
        
        console.log(`📧 Код для ${contact}: ${code}`);
        
        res.json({ 
            success: true, 
            message: 'Код отправлен. (В тестовом режиме код выведен в консоль)'
        });
        
    } catch (error) {
        console.error('Ошибка отправки кода:', error);
        res.status(500).json({ error: 'Ошибка отправки кода' });
    }
});

router.post('/verify-code', async (req, res) => {
    try {
        const { contact, code } = req.body;
        
        if (!contact || !code) {
            return res.status(400).json({ error: 'Введите код' });
        }
        
        const result = await pool.query(
            `SELECT * FROM verification_codes 
             WHERE contact = $1 AND code = $2 AND expires_at > NOW()`,
            [contact, code]
        );
        
        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Неверный или просроченный код' });
        }
        
        await pool.query(`DELETE FROM verification_codes WHERE contact = $1`, [contact]);
        
        const userResult = await pool.query(
            `SELECT id, user_name, email, phone, user_type, is_verified
             FROM users 
             WHERE email = $1 OR phone = $1
             AND is_deleted = false`,
            [contact]
        );
        
        if (userResult.rows.length === 0) {
            return res.status(404).json({ error: 'Пользователь не найден' });
        }
        
        const user = userResult.rows[0];
        
        const token = Buffer.from(`${user.id}:${Date.now()}`).toString('base64');
        
        res.json({
            success: true,
            message: 'Вход выполнен успешно',
            token: token,
            user: {
                id: user.id,
                user_name: user.user_name,
                email: user.email,
                phone: user.phone,
                user_type: user.user_type,
                is_verified: user.is_verified
            }
        });
        
    } catch (error) {
        console.error('Ошибка проверки кода:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

router.get('/users', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, user_name, last_name, first_name, middle_name, 
                    phone, email, user_type, rating, completed_deals, is_verified
             FROM users 
             WHERE is_deleted = false
             ORDER BY id`
        );
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка получения пользователей' });
    }
});

module.exports = router;