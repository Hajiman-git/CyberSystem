const express = require('express');
const router = express.Router();
const pool = require('../db');


router.get('/products', async (req, res) => {
    try {
        const {
            page = 1,
            limit = 12,
            search,
            minPrice,
            maxPrice,
            brandId,
            condition,
            sortBy = 'newest'
        } = req.query;

        const offset = (page - 1) * limit;
        const params = [];
        let paramIndex = 1;
        
        let query = `
            SELECT 
                tp.id,
                tp.title,
                tp.description,
                tp.price,
                tp.condition,
                tp.images,
                tp.views,
                tp.created_at,
                tb.id as brand_id,
                tb.name as brand_name,
                u.id as seller_id,
                u.user_name as seller_username,
                u.user_type as seller_type,
                u.company_name,
                u.rating as seller_rating,
                u.is_verified as seller_verified,
                CASE 
                    WHEN u.user_type = 'business' THEN 'gold'
                    WHEN u.user_type = 'ip' THEN 'silver'
                    ELSE 'bronze'
                END as seller_verification_level
            FROM tech_products tp
            JOIN users u ON tp.seller_id = u.id
            JOIN tech_brands tb ON tp.brand_id = tb.id
            WHERE tp.is_deleted = false AND tp.status = 'active'
        `;
        
        if (search) {
            query += ` AND tp.search_vector @@ plainto_tsquery('russian', $${paramIndex})`;
            params.push(search);
            paramIndex++;
        }
        
        if (minPrice) {
            query += ` AND tp.price >= $${paramIndex}`;
            params.push(minPrice);
            paramIndex++;
        }
        
        if (maxPrice) {
            query += ` AND tp.price <= $${paramIndex}`;
            params.push(maxPrice);
            paramIndex++;
        }
        
        if (brandId) {
            query += ` AND tp.brand_id = $${paramIndex}`;
            params.push(brandId);
            paramIndex++;
        }
        
        if (condition) {
            query += ` AND tp.condition = $${paramIndex}`;
            params.push(condition);
            paramIndex++;
        }
        
        switch (sortBy) {
            case 'price_asc':
                query += ` ORDER BY tp.price ASC`;
                break;
            case 'price_desc':
                query += ` ORDER BY tp.price DESC`;
                break;
            case 'popular':
                query += ` ORDER BY tp.views DESC, tp.created_at DESC`;
                break;
            case 'newest':
            default:
                query += ` ORDER BY tp.created_at DESC`;
                break;
        }
        
        query += ` LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
        params.push(limit, offset);
        
        const result = await pool.query(query, params);
        
        let countQuery = `
            SELECT COUNT(*) as total
            FROM tech_products tp
            WHERE tp.is_deleted = false AND tp.status = 'active'
        `;
        const countParams = [];
        let countIndex = 1;
        
        if (search) {
            countQuery += ` AND tp.search_vector @@ plainto_tsquery('russian', $${countIndex})`;
            countParams.push(search);
            countIndex++;
        }
        
        if (minPrice) {
            countQuery += ` AND tp.price >= $${countIndex}`;
            countParams.push(minPrice);
            countIndex++;
        }
        
        if (maxPrice) {
            countQuery += ` AND tp.price <= $${countIndex}`;
            countParams.push(maxPrice);
            countIndex++;
        }
        
        if (brandId) {
            countQuery += ` AND tp.brand_id = $${countIndex}`;
            countParams.push(brandId);
            countIndex++;
        }
        
        if (condition) {
            countQuery += ` AND tp.condition = $${countIndex}`;
            countParams.push(condition);
        }
        
        const countResult = await pool.query(countQuery, countParams);
        const total = parseInt(countResult.rows[0].total);
        
        res.json({
            success: true,
            data: result.rows.map(row => ({
                ...row,
                images: row.images || []
            })),
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: total,
                pages: Math.ceil(total / limit)
            }
        });
        
    } catch (error) {
        console.error('Ошибка получения товаров:', error);
        res.status(500).json({ error: 'Ошибка получения товаров' });
    }
});


router.get('/products/:id', async (req, res) => {
    try {
        const { id } = req.params;
        
        await pool.query(`UPDATE tech_products SET views = views + 1 WHERE id = $1`, [id]);
        
        const result = await pool.query(`
            SELECT 
                tp.*,
                tb.id as brand_id,
                tb.name as brand_name,
                tb.logo_url as brand_logo,
                u.id as seller_id,
                u.user_name as seller_username,
                u.last_name as seller_last_name,
                u.first_name as seller_first_name,
                u.user_type as seller_type,
                u.company_name,
                u.rating as seller_rating,
                u.completed_deals as seller_completed_deals,
                u.is_verified as seller_verified,
                u.created_at as seller_joined,
                CASE 
                    WHEN u.user_type = 'business' THEN 'gold'
                    WHEN u.user_type = 'ip' THEN 'silver'
                    ELSE 'bronze'
                END as seller_verification_level,
                ts.ram_gb,
                ts.storage_gb,
                ts.color,
                ts.screen_size_inches,
                ts.processor,
                ts.battery_mah,
                ts.camera_mp
            FROM tech_products tp
            JOIN users u ON tp.seller_id = u.id
            JOIN tech_brands tb ON tp.brand_id = tb.id
            LEFT JOIN tech_specs ts ON tp.id = ts.product_id
            WHERE tp.id = $1 AND tp.is_deleted = false
        `, [id]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Товар не найден' });
        }
        
        res.json({
            success: true,
            data: {
                ...result.rows[0],
                images: result.rows[0].images || []
            }
        });
        
    } catch (error) {
        console.error('Ошибка получения товара:', error);
        res.status(500).json({ error: 'Ошибка получения товара' });
    }
});


router.get('/my-products', async (req, res) => {
    try {
        const userId = req.headers['user-id'];
        
        if (!userId) {
            return res.status(401).json({ error: 'Необходима авторизация' });
        }
        
        const result = await pool.query(`
            SELECT 
                tp.id,
                tp.title,
                tp.price,
                tp.condition,
                tp.images,
                tp.views,
                tp.status,
                tp.created_at,
                tb.name as brand_name,
                (SELECT COUNT(*) FROM cart_items WHERE tech_product_id = tp.id) as in_cart_count,
                (SELECT COUNT(*) FROM favorites WHERE tech_product_id = tp.id) as in_favorites_count
            FROM tech_products tp
            JOIN tech_brands tb ON tp.brand_id = tb.id
            WHERE tp.seller_id = $1 AND tp.is_deleted = false
            ORDER BY tp.created_at DESC
        `, [userId]);
        
        res.json({
            success: true,
            data: result.rows.map(row => ({
                ...row,
                images: row.images || []
            }))
        });
        
    } catch (error) {
        console.error('Ошибка получения товаров продавца:', error);
        res.status(500).json({ error: 'Ошибка получения товаров' });
    }
});


router.post('/products', async (req, res) => {
    try {
        const {
            userId,
            title,
            description,
            price,
            condition,
            brandId,
            categoryId,
            year_of_manufacture,
            warranty_months,
            images,
            specs
        } = req.body;
        
        if (!userId) {
            return res.status(401).json({ error: 'Необходима авторизация' });
        }
        
        if (!title || !price || !brandId || !categoryId) {
            return res.status(400).json({ error: 'Заполните обязательные поля' });
        }
        
        const userCheck = await pool.query(`SELECT id FROM users WHERE id = $1 AND is_deleted = false`, [userId]);
        if (userCheck.rows.length === 0) {
            return res.status(404).json({ error: 'Пользователь не найден' });
        }

        const imagesJson = JSON.stringify(images && images.length ? images : []);

        const result = await pool.query(`
            INSERT INTO tech_products (
                seller_id, title, description, price, condition, 
                brand_id, category_id, year_of_manufacture, warranty_months, images
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)
            RETURNING id
        `, [userId, title, description, price, condition, brandId, categoryId, year_of_manufacture, warranty_months, imagesJson]);
        
        const productId = result.rows[0].id;
        
        if (specs && Object.keys(specs).length > 0) {
            await pool.query(`
                INSERT INTO tech_specs (
                    product_id, ram_gb, storage_gb, color, screen_size_inches, 
                    processor, battery_mah, camera_mp
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            `, [
                productId,
                specs.ram_gb || null,
                specs.storage_gb || null,
                specs.color || null,
                specs.screen_size_inches || null,
                specs.processor || null,
                specs.battery_mah || null,
                specs.camera_mp || null
            ]);
        }
        
        res.json({
            success: true,
            message: 'Товар успешно создан',
            productId: productId
        });
        
    } catch (error) {
        console.error('Ошибка создания товара:', error);
        res.status(500).json({ error: 'Ошибка создания товара' });
    }
});


router.put('/products/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { userId, title, description, price, condition, brandId, categoryId, year_of_manufacture, warranty_months, images, specs } = req.body;
        
        if (!userId) {
            return res.status(401).json({ error: 'Необходима авторизация' });
        }
        
        const productCheck = await pool.query(`
            SELECT seller_id FROM tech_products WHERE id = $1 AND is_deleted = false
        `, [id]);
        
        if (productCheck.rows.length === 0) {
            return res.status(404).json({ error: 'Товар не найден' });
        }
        
        if (productCheck.rows[0].seller_id !== parseInt(userId)) {
            return res.status(403).json({ error: 'Вы не можете редактировать этот товар' });
        }
        

        const imagesJson = images ? JSON.stringify(images) : null;

        await pool.query(`
            UPDATE tech_products SET
                title = COALESCE($1, title),
                description = COALESCE($2, description),
                price = COALESCE($3, price),
                condition = COALESCE($4, condition),
                brand_id = COALESCE($5, brand_id),
                category_id = COALESCE($6, category_id),
                year_of_manufacture = COALESCE($7, year_of_manufacture),
                warranty_months = COALESCE($8, warranty_months),
                images = COALESCE($9::jsonb, images),
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $10
        `, [title, description, price, condition, brandId, categoryId, year_of_manufacture, warranty_months, imagesJson, id]);
                
        if (specs) {
            await pool.query(`
                UPDATE tech_specs SET
                    ram_gb = COALESCE($1, ram_gb),
                    storage_gb = COALESCE($2, storage_gb),
                    color = COALESCE($3, color),
                    screen_size_inches = COALESCE($4, screen_size_inches),
                    processor = COALESCE($5, processor),
                    battery_mah = COALESCE($6, battery_mah),
                    camera_mp = COALESCE($7, camera_mp),
                    updated_at = CURRENT_TIMESTAMP
                WHERE product_id = $8
            `, [
                specs.ram_gb || null,
                specs.storage_gb || null,
                specs.color || null,
                specs.screen_size_inches || null,
                specs.processor || null,
                specs.battery_mah || null,
                specs.camera_mp || null,
                id
            ]);
        }
        
        res.json({
            success: true,
            message: 'Товар успешно обновлен'
        });
        
    } catch (error) {
        console.error('Ошибка обновления товара:', error);
        res.status(500).json({ error: 'Ошибка обновления товара' });
    }
});


router.delete('/products/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.headers['user-id'];
        
        if (!userId) {
            return res.status(401).json({ error: 'Необходима авторизация' });
        }
        
        const productCheck = await pool.query(`
            SELECT seller_id FROM tech_products WHERE id = $1 AND is_deleted = false
        `, [id]);
        
        if (productCheck.rows.length === 0) {
            return res.status(404).json({ error: 'Товар не найден' });
        }
        
        if (productCheck.rows[0].seller_id !== parseInt(userId)) {
            return res.status(403).json({ error: 'Вы не можете удалить этот товар' });
        }
        
        await pool.query(`
            UPDATE tech_products SET 
                is_deleted = true, 
                deleted_at = CURRENT_TIMESTAMP,
                status = 'archived'
            WHERE id = $1
        `, [id]);
        
        res.json({
            success: true,
            message: 'Товар успешно удален'
        });
        
    } catch (error) {
        console.error('Ошибка удаления товара:', error);
        res.status(500).json({ error: 'Ошибка удаления товара' });
    }
});


router.get('/cart', async (req, res) => {
    try {
        const userId = req.headers['user-id'];
        
        if (!userId) {
            return res.json({ success: true, data: [], total: 0, totalQuantity: 0 });
        }
        
        const result = await pool.query(`
            SELECT 
                ci.id as cart_item_id,
                ci.quantity,
                ci.price_at_add,
                tp.id as product_id,
                tp.title,
                tp.price,
                tp.images,
                tp.condition,
                u.user_name as seller_name,
                u.id as seller_id
            FROM cart_items ci
            JOIN tech_products tp ON ci.tech_product_id = tp.id
            JOIN users u ON tp.seller_id = u.id
            WHERE ci.user_id = $1 AND ci.product_type = 'tech' AND tp.is_deleted = false
        `, [userId]);
        
        const total = result.rows.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        const totalQuantity = result.rows.reduce((sum, item) => sum + item.quantity, 0);
        
        res.json({
            success: true,
            data: result.rows.map(row => ({
                ...row,
                images: row.images || []
            })),
            total: total,
            totalQuantity: totalQuantity
        });
        
    } catch (error) {
        console.error('Ошибка получения корзины:', error);
        res.status(500).json({ error: 'Ошибка получения корзины' });
    }
});


router.post('/cart', async (req, res) => {
    try {
        const { userId, productId, quantity = 1 } = req.body;
        
        if (!userId) {
            return res.status(401).json({ error: 'Необходима авторизация' });
        }
        
        if (!productId) {
            return res.status(400).json({ error: 'ID товара обязателен' });
        }
        
        if (quantity < 1) {
            return res.status(400).json({ error: 'Количество должно быть больше 0' });
        }
        
        const product = await pool.query(
            `SELECT price FROM tech_products WHERE id = $1 AND is_deleted = false`,
            [productId]
        );
        
        if (product.rows.length === 0) {
            return res.status(404).json({ error: 'Товар не найден' });
        }
        
        const priceAtAdd = product.rows[0].price;
        
        await pool.query(`
            INSERT INTO cart_items (user_id, product_type, tech_product_id, quantity, price_at_add)
            VALUES ($1, 'tech', $2, $3, $4)
            ON CONFLICT (user_id, tech_product_id) 
            WHERE product_type = 'tech' AND tech_product_id IS NOT NULL
            DO UPDATE SET quantity = EXCLUDED.quantity, updated_at = CURRENT_TIMESTAMP
        `, [userId, productId, quantity, priceAtAdd]);
        
        res.json({
            success: true,
            message: 'Корзина обновлена'
        });
        
    } catch (error) {
        console.error('Ошибка обновления корзины:', error);
        res.status(500).json({ error: 'Ошибка обновления корзины' });
    }
});


router.delete('/cart/:productId', async (req, res) => {
    try {
        const { productId } = req.params;
        const userId = req.headers['user-id'];
        
        if (!userId) {
            return res.status(401).json({ error: 'Необходима авторизация' });
        }
        
        await pool.query(`
            DELETE FROM cart_items 
            WHERE user_id = $1 AND tech_product_id = $2 AND product_type = 'tech'
        `, [userId, productId]);
        
        res.json({
            success: true,
            message: 'Товар удален из корзины'
        });
        
    } catch (error) {
        console.error('Ошибка удаления из корзины:', error);
        res.status(500).json({ error: 'Ошибка удаления из корзины' });
    }
});


router.get('/favorites', async (req, res) => {
    try {
        const userId = req.headers['user-id'];
        
        if (!userId) {
            return res.json({ success: true, data: [] });
        }
        
        const result = await pool.query(`
            SELECT 
                f.id as favorite_id,
                f.created_at as favorited_at,
                tp.id as product_id,
                tp.title,
                tp.price,
                tp.images,
                tp.condition,
                tb.name as brand_name,
                u.user_name as seller_name,
                u.id as seller_id
            FROM favorites f
            JOIN tech_products tp ON f.tech_product_id = tp.id
            JOIN tech_brands tb ON tp.brand_id = tb.id
            JOIN users u ON tp.seller_id = u.id
            WHERE f.user_id = $1 AND f.tech_product_id IS NOT NULL AND tp.is_deleted = false
            ORDER BY f.created_at DESC
        `, [userId]);
        
        res.json({
            success: true,
            data: result.rows.map(row => ({
                ...row,
                images: row.images || []
            }))
        });
        
    } catch (error) {
        console.error('Ошибка получения избранного:', error);
        res.status(500).json({ error: 'Ошибка получения избранного' });
    }
});


router.post('/favorites', async (req, res) => {
    try {
        const { userId, productId } = req.body;
        
        if (!userId) {
            return res.status(401).json({ error: 'Необходима авторизация' });
        }
        
        if (!productId) {
            return res.status(400).json({ error: 'ID товара обязателен' });
        }
        
        const existing = await pool.query(
            `SELECT id FROM favorites WHERE user_id = $1 AND tech_product_id = $2`,
            [userId, productId]
        );
        
        if (existing.rows.length > 0) {
            return res.status(400).json({ error: 'Товар уже в избранном' });
        }
        
        await pool.query(
            `INSERT INTO favorites (user_id, tech_product_id) VALUES ($1, $2)`,
            [userId, productId]
        );
        
        res.json({
            success: true,
            message: 'Товар добавлен в избранное'
        });
        
    } catch (error) {
        console.error('Ошибка добавления в избранное:', error);
        res.status(500).json({ error: 'Ошибка добавления в избранное' });
    }
});

router.delete('/favorites/:productId', async (req, res) => {
    try {
        const { productId } = req.params;
        const userId = req.headers['user-id'];
        
        if (!userId) {
            return res.status(401).json({ error: 'Необходима авторизация' });
        }
        
        await pool.query(
            `DELETE FROM favorites WHERE user_id = $1 AND tech_product_id = $2`,
            [userId, productId]
        );
        
        res.json({
            success: true,
            message: 'Товар удален из избранного'
        });
        
    } catch (error) {
        console.error('Ошибка удаления из избранного:', error);
        res.status(500).json({ error: 'Ошибка удаления из избранного' });
    }
});


router.get('/brands', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT id, name, logo_url
            FROM tech_brands
            ORDER BY name
        `);
        
        res.json({
            success: true,
            data: result.rows
        });
        
    } catch (error) {
        console.error('Ошибка получения брендов:', error);
        res.status(500).json({ error: 'Ошибка получения брендов' });
    }
});


router.get('/categories', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT id, name, slug
            FROM tech_categories
            ORDER BY name
        `);
        
        res.json({
            success: true,
            data: result.rows
        });
        
    } catch (error) {
        console.error('Ошибка получения категорий:', error);
        res.status(500).json({ error: 'Ошибка получения категорий' });
    }
});



router.get('/users/:id', async (req, res) => {
    try {
        const { id } = req.params;
        
        const result = await pool.query(`
            SELECT id, user_name, email, phone, bio, rating, completed_deals, user_type, full_name
            FROM users
            WHERE id = $1 AND is_deleted = false
        `, [id]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Пользователь не найден' });
        }
        
        res.json({
            success: true,
            data: result.rows[0]
        });
        
    } catch (error) {
        console.error('Ошибка получения пользователя:', error);
        res.status(500).json({ error: 'Ошибка получения пользователя' });
    }
});


router.put('/users/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { userId, email, phone, bio } = req.body;
        
        if (!userId || parseInt(userId) !== parseInt(id)) {
            return res.status(403).json({ error: 'Вы не можете редактировать этот профиль' });
        }
        
        const result = await pool.query(`
            UPDATE users
            SET email = COALESCE($1, email),
                phone = COALESCE($2, phone),
                bio = COALESCE($3, bio),
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $4 AND is_deleted = false
            RETURNING id, user_name, email, phone, bio, user_type
        `, [email, phone, bio, id]);
        
        res.json({
            success: true,
            message: 'Профиль обновлен',
            user: result.rows[0]
        });
        
    } catch (error) {
        console.error('Ошибка обновления пользователя:', error);
        res.status(500).json({ error: 'Ошибка обновления пользователя' });
    }
});

module.exports = router;