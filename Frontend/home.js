// =====================================================
// ГЛАВНАЯ СТРАНИЦА - ТОВАРЫ
// =====================================================

let currentUser = null;
let currentFilters = {
    page: 1,
    limit: 12,
    search: '',
    minPrice: '',
    maxPrice: '',
    brandId: '',
    condition: '',
    sortBy: 'newest'
};
let allBrands = [];
let favoritesIds = new Set();
let cartItems = [];

// =====================================================
// ИНИЦИАЛИЗАЦИЯ
// =====================================================
document.addEventListener('DOMContentLoaded', () => {
    loadUserData();
    loadBrands();
    loadProducts();
    setupEventListeners();
});

// =====================================================
// ЗАГРУЗКА ДАННЫХ ПОЛЬЗОВАТЕЛЯ
// =====================================================
function loadUserData() {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const userJson = localStorage.getItem('user') || sessionStorage.getItem('user');
    
    if (token && userJson) {
        currentUser = JSON.parse(userJson);
        updateAuthUI(true);
        loadFavorites();
        loadCart();
    } else {
        updateAuthUI(false);
    }
}

// Кастомные стрелки для number input
document.querySelectorAll('.number-input-wrapper').forEach(wrapper => {
    const input = wrapper.querySelector('input[type="number"]');
    if (!input) return;
    
    // Стрелка вверх
    const arrowUp = wrapper.querySelector('::before');
    // Стрелка вниз
    const arrowDown = wrapper.querySelector('::after');
    
    // Обработчик для увеличения
    wrapper.addEventListener('click', (e) => {
        const rect = wrapper.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const width = wrapper.offsetWidth;
        
        // Проверяем клик по правой стороне (где стрелки)
        if (x > width - 30) {
            const step = parseFloat(input.step) || 1;
            const currentValue = parseFloat(input.value) || 0;
            
            // Верхняя половина - увеличение
            if (y < rect.height / 2) {
                input.value = currentValue + step;
                input.dispatchEvent(new Event('change'));
            } 
            // Нижняя половина - уменьшение
            else {
                input.value = currentValue - step;
                input.dispatchEvent(new Event('change'));
            }
        }
    });
});


function updateAuthUI(isAuthorized) {
    const authButtons = document.getElementById('authButtons');
    const userMenu = document.getElementById('userMenu');
    const userNameDisplay = document.getElementById('userNameDisplay');
    const userTypeBadge = document.getElementById('userTypeBadge');
    const userAvatarPlaceholder = document.getElementById('userAvatarPlaceholder');
    
    if (isAuthorized && currentUser) {
        if (authButtons) authButtons.style.display = 'none';
        if (userMenu) userMenu.style.display = 'block';
        if (userNameDisplay) userNameDisplay.textContent = currentUser.user_name;
        
        let typeText = '';
        let typeClass = '';
        switch (currentUser.user_type) {
            case 'business':
                typeText = 'Компания';
                typeClass = 'badge-gold';
                break;
            case 'ip':
                typeText = 'ИП';
                typeClass = 'badge-silver';
                break;
            default:
                typeText = 'Физ. лицо';
                typeClass = 'badge-bronze';
                break;
        }
        
        if (userTypeBadge) {
            userTypeBadge.textContent = typeText;
            userTypeBadge.className = `user-type-badge ${typeClass}`;
        }
        
        if (userAvatarPlaceholder) {
            const firstLetter = currentUser.user_name ? currentUser.user_name.charAt(0).toUpperCase() : 'U';
            userAvatarPlaceholder.textContent = firstLetter;
        }
        
    } else {
        if (authButtons) authButtons.style.display = 'flex';
        if (userMenu) userMenu.style.display = 'none';
    }
}


async function loadBrands() {
    try {
        const response = await fetch('/api/brands');
        const result = await response.json();
        
        if (result.success) {
            allBrands = result.data;
            const brandSelect = document.getElementById('brandFilter');
            if (brandSelect) {
                brandSelect.innerHTML = '<option value="">Все бренды</option>';
                allBrands.forEach(brand => {
                    const option = document.createElement('option');
                    option.value = brand.id;
                    option.textContent = brand.name;
                    brandSelect.appendChild(option);
                });
            }
        }
    } catch (error) {
        console.error('Ошибка загрузки брендов:', error);
    }
}


async function loadProducts() {
    const productsGrid = document.getElementById('productsGrid');
    const productsCount = document.getElementById('productsCount');
    
    if (!productsGrid) return;
    
    productsGrid.innerHTML = '<div class="loading-spinner">Загрузка товаров...</div>';
    
    try {
        const params = new URLSearchParams();
        params.append('page', currentFilters.page);
        params.append('limit', currentFilters.limit);
        if (currentFilters.search) params.append('search', currentFilters.search);
        if (currentFilters.minPrice) params.append('minPrice', currentFilters.minPrice);
        if (currentFilters.maxPrice) params.append('maxPrice', currentFilters.maxPrice);
        if (currentFilters.brandId) params.append('brandId', currentFilters.brandId);
        if (currentFilters.condition) params.append('condition', currentFilters.condition);
        if (currentFilters.sortBy) params.append('sortBy', currentFilters.sortBy);
        
        const response = await fetch(`/api/products?${params.toString()}`);
        const result = await response.json();
        
        if (result.success) {
            if (productsCount) {
                productsCount.textContent = `${result.pagination.total} товаров`;
            }
            
            if (result.data.length === 0) {
                productsGrid.innerHTML = '<div class="empty-products">Ничего не найдено</div>';
                return;
            }
            
            productsGrid.innerHTML = '';
            result.data.forEach(product => {
                const card = createProductCard(product);
                productsGrid.appendChild(card);
            });
            
            updatePagination(result.pagination);
        }
        
    } catch (error) {
        console.error('Ошибка:', error);
        productsGrid.innerHTML = '<div class="error-products">Ошибка загрузки товаров</div>';
    }
}


function createProductCard(product) {
    const card = document.createElement('div');
    card.className = 'product-card';
    card.dataset.id = product.id;
    
    const firstImage = product.images && product.images.length > 0 
        ? product.images[0] 
        : '/img/no-image.jpg';
    
    const isFavorite = favoritesIds.has(product.id);
    
    const cartItem = cartItems.find(item => item.product_id === product.id);
    const cartQuantity = cartItem ? cartItem.quantity : 0;
    
    const verificationStars = {
        bronze: '★☆☆',
        silver: '★★☆',
        gold: '★★★'
    };
    
    const sellerLevel = product.seller_verification_level || 'bronze';
    const stars = verificationStars[sellerLevel] || '★☆☆';
    const sellerName = product.company_name || product.seller_username;
    
    card.innerHTML = `
        <div class="product-image-wrapper">
            <img src="${firstImage}" alt="${product.title}" class="product-image" 
                 onerror="this.src='/img/no-image.jpg'">
            <button class="favorite-btn ${isFavorite ? 'active' : ''}" data-id="${product.id}">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="${isFavorite ? '#ffd700' : 'none'}" stroke="currentColor" stroke-width="1.5">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                </svg>
            </button>
            ${cartQuantity > 0 ? `<span class="cart-badge">${cartQuantity}</span>` : ''}
        </div>
        <div class="product-info">
            <h3 class="product-title">${escapeHtml(product.title)}</h3>
            <div class="product-seller">
                <span class="seller-verification ${sellerLevel}">${stars}</span>
                <span class="seller-name">${escapeHtml(sellerName)}</span>
            </div>
            <div class="product-price">${formatPrice(product.price)} ₽</div>
            <div class="product-condition ${product.condition}">${getConditionText(product.condition)}</div>
            <div class="product-actions">
                <div class="quantity-selector" data-id="${product.id}">
                    <button class="qty-minus" ${cartQuantity === 0 ? 'disabled' : ''}>-</button>
                    <span class="qty-value">${cartQuantity || 0}</span>
                    <button class="qty-plus">+</button>
                </div>
                <button class="buy-btn" data-id="${product.id}" data-price="${product.price}">
                    В корзину
                </button>
            </div>
        </div>
    `;
    
    
    card.addEventListener('click', (e) => {
        if (!e.target.closest('.favorite-btn') && !e.target.closest('.buy-btn') && !e.target.closest('.quantity-selector')) {
            openProductModal(product.id);
        }
    });
    
    
    const favoriteBtn = card.querySelector('.favorite-btn');
    favoriteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFavorite(product.id, favoriteBtn);
    });
    
    
    const minusBtn = card.querySelector('.qty-minus');
    const plusBtn = card.querySelector('.qty-plus');
    const qtySpan = card.querySelector('.qty-value');
    
    minusBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const newQty = Math.max(0, cartQuantity - 1);
        await updateCartQuantity(product.id, newQty);
    });
    
    plusBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const newQty = cartQuantity + 1;
        await updateCartQuantity(product.id, newQty);
    });
    
    return card;
}


async function updateCartQuantity(productId, quantity) {
    if (!currentUser) {
        window.location.href = '/login/login.html';
        return;
    }
    
    try {
        const response = await fetch('/api/cart', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: currentUser.id, productId, quantity })
        });
        
        if (response.ok) {
            await loadCart();
            await loadProducts();
            updateCartCount();
            showNotification(quantity === 0 ? 'Товар удален из корзины' : 'Корзина обновлена');
        }
    } catch (error) {
        console.error('Ошибка:', error);
    }
}


async function openProductModal(productId) {
    const modal = document.getElementById('productModal');
    const modalTitle = document.getElementById('productModalTitle');
    const modalBody = document.getElementById('productModalBody');
    
    if (!modal) return;
    
    modalBody.innerHTML = '<div class="loading-spinner">Загрузка...</div>';
    modal.style.display = 'flex';
    
    try {
        const response = await fetch(`/api/products/${productId}`);
        const result = await response.json();
        
        if (result.success) {
            const product = result.data;
            modalTitle.textContent = product.title;
            modalBody.innerHTML = createProductModalContent(product);
            setupModalEvents(product);
        } else {
            modalBody.innerHTML = '<div class="error">Ошибка загрузки товара</div>';
        }
    } catch (error) {
        console.error('Ошибка:', error);
        modalBody.innerHTML = '<div class="error">Ошибка загрузки товара</div>';
    }
}


function createProductModalContent(product) {
    const images = product.images || [];
    const firstImage = images.length > 0 ? images[0] : '/img/no-image.jpg';
    
    const verificationStars = {
        bronze: '★☆☆ (Обычный продавец)',
        silver: '★★☆ (Малый бизнес)',
        gold: '★★★ (Официальный партнер)'
    };
    
    const sellerLevel = product.seller_verification_level || 'bronze';
    const sellerName = product.company_name || `${product.seller_last_name} ${product.seller_first_name}`;
    
    const cartItem = cartItems.find(item => item.product_id === product.id);
    const cartQuantity = cartItem ? cartItem.quantity : 0;
    
    const specs = [];
    if (product.ram_gb) specs.push(`ОЗУ: ${product.ram_gb} ГБ`);
    if (product.storage_gb) specs.push(`Память: ${product.storage_gb} ГБ`);
    if (product.processor) specs.push(`Процессор: ${product.processor}`);
    if (product.screen_size_inches) specs.push(`Экран: ${product.screen_size_inches}"`);
    if (product.battery_mah) specs.push(`Батарея: ${product.battery_mah} мАч`);
    if (product.camera_mp) specs.push(`Камера: ${product.camera_mp} МП`);
    if (product.color) specs.push(`Цвет: ${product.color}`);
    if (product.brand_name) specs.push(`Бренд: ${product.brand_name}`);
    if (product.warranty_months) specs.push(`Гарантия: ${product.warranty_months} мес.`);
    if (product.year_of_manufacture) specs.push(`Год: ${product.year_of_manufacture}`);
    
    const isFavorite = favoritesIds.has(product.id);
    
    let imagesHtml = '';
    if (images.length > 0) {
        imagesHtml = `
            <div class="main-image">
                <img src="${firstImage}" alt="${product.title}" id="modalMainImage">
            </div>
            <div class="thumbnails" id="modalThumbnails">
                ${images.map(img => `
                    <img src="${img}" alt="thumbnail" class="thumbnail" data-img="${img}">
                `).join('')}
            </div>
        `;
    } else {
        imagesHtml = `
            <div class="main-image">
                <img src="/img/no-image.jpg" alt="Нет изображения" id="modalMainImage">
            </div>
        `;
    }
    
    return `
        <div class="product-modal-grid">
            <div class="product-modal-gallery">
                ${imagesHtml}
            </div>
            <div class="product-modal-info">
                <div class="product-modal-price">${formatPrice(product.price)} ₽</div>
                
                <div class="product-modal-seller">
                    <div class="seller-header">
                        <span class="seller-verification ${sellerLevel}">${verificationStars[sellerLevel]}</span>
                        <span class="seller-name">${escapeHtml(sellerName)}</span>
                    </div>
                    <div class="seller-stats">
                        <span>Рейтинг: ${product.seller_rating || 0}★</span>
                        <span>Сделок: ${product.seller_completed_deals || 0}</span>
                        <span>Сайт с: ${formatDate(product.seller_joined)}</span>
                    </div>
                </div>
                
                ${specs.length > 0 ? `
                <div class="product-modal-specs">
                    <h4>Характеристики</h4>
                    <div class="specs-grid">
                        ${specs.map(spec => `<div class="spec-item">${spec}</div>`).join('')}
                    </div>
                </div>
                ` : ''}
                
                <div class="product-modal-description">
                    <h4>Описание</h4>
                    <p>${escapeHtml(product.description || 'Описание отсутствует')}</p>
                </div>
                
                <div class="product-modal-quantity">
                    <label>Количество:</label>
                    <div class="modal-quantity-selector">
                        <button class="modal-qty-minus" id="modalQtyMinus">-</button>
                        <span class="modal-qty-value" id="modalQtyValue">${cartQuantity || 1}</span>
                        <button class="modal-qty-plus" id="modalQtyPlus">+</button>
                    </div>
                </div>
                
                <div class="product-modal-actions">
                    <button class="favorite-modal-btn ${isFavorite ? 'active' : ''}" id="modalFavoriteBtn">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="${isFavorite ? '#ffd700' : 'none'}" stroke="currentColor" stroke-width="1.5">
                            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                        </svg>
                        Избранное
                    </button>
                    <button class="buy-modal-btn" id="modalBuyBtn">
                        В корзину
                    </button>
                </div>
            </div>
        </div>
    `;
}


function setupModalEvents(product) {
    document.querySelectorAll('.thumbnail').forEach(thumb => {
        thumb.addEventListener('click', () => {
            const mainImage = document.getElementById('modalMainImage');
            if (mainImage) mainImage.src = thumb.dataset.img;
        });
    });
    
    let modalQuantity = 1;
    const cartItem = cartItems.find(item => item.product_id === product.id);
    if (cartItem) modalQuantity = cartItem.quantity;
    
    const qtyValue = document.getElementById('modalQtyValue');
    const qtyMinus = document.getElementById('modalQtyMinus');
    const qtyPlus = document.getElementById('modalQtyPlus');
    
    if (qtyValue) qtyValue.textContent = modalQuantity;
    
    if (qtyMinus) {
        qtyMinus.addEventListener('click', () => {
            if (modalQuantity > 1) {
                modalQuantity--;
                qtyValue.textContent = modalQuantity;
            }
        });
    }
    
    if (qtyPlus) {
        qtyPlus.addEventListener('click', () => {
            modalQuantity++;
            qtyValue.textContent = modalQuantity;
        });
    }
    
    const favBtn = document.getElementById('modalFavoriteBtn');
    if (favBtn) {
        favBtn.addEventListener('click', async () => {
            const wasFavorite = favoritesIds.has(product.id);
            await toggleFavorite(product.id, favBtn);
            
            if (!wasFavorite && favoritesIds.has(product.id)) {
                favBtn.classList.add('active');
                const svg = favBtn.querySelector('svg');
                if (svg) svg.setAttribute('fill', '#ffd700');
            } else if (wasFavorite && !favoritesIds.has(product.id)) {
                favBtn.classList.remove('active');
                const svg = favBtn.querySelector('svg');
                if (svg) svg.setAttribute('fill', 'none');
            }
        });
    }
    
    const buyBtn = document.getElementById('modalBuyBtn');
    if (buyBtn) {
        buyBtn.addEventListener('click', async () => {
            await addToCart(product.id, product.price, modalQuantity);
            const modal = document.getElementById('productModal');
            if (modal) modal.style.display = 'none';
        });
    }
}


async function addToCart(productId, price, quantity = 1) {
    if (!currentUser) {
        window.location.href = '/login/login.html';
        return;
    }
    
    try {
        const response = await fetch('/api/cart', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: currentUser.id, productId, quantity })
        });
        
        if (response.ok) {
            await loadCart();
            await loadProducts();
            updateCartCount();
            showNotification(`Товар добавлен в корзину (${quantity} шт.)`);
        }
    } catch (error) {
        console.error('Ошибка:', error);
    }
}


async function loadCart() {
    if (!currentUser) return;
    
    try {
        const response = await fetch('/api/cart', {
            headers: { 'user-id': currentUser.id }
        });
        const result = await response.json();
        
        if (result.success) {
            cartItems = result.data;
            updateCartCount();
        }
    } catch (error) {
        console.error('Ошибка загрузки корзины:', error);
    }
}


function updateCartCount() {
    const countElement = document.getElementById('cartCount');
    if (countElement) {
        const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
        countElement.textContent = totalItems;
    }
}


async function openCartModal() {
    if (!currentUser) {
        window.location.href = '/login/login.html';
        return;
    }
    
    const modal = document.getElementById('cartModal');
    const cartList = document.getElementById('cartItemsList');
    const cartTotal = document.getElementById('cartTotal');
    
    if (!modal) return;
    
    await loadCart();
    
    if (cartItems.length === 0) {
        cartList.innerHTML = '<div class="empty-cart">Корзина пуста</div>';
        if (cartTotal) cartTotal.textContent = '0';
    } else {
        let html = '';
        let total = 0;
        
        for (const item of cartItems) {
            const itemTotal = item.price * item.quantity;
            total += itemTotal;
            
            const firstImage = item.images && item.images.length > 0 
                ? item.images[0] 
                : '/img/no-image.jpg';
            
            html += `
                <div class="cart-item" data-id="${item.product_id}">
                    <div class="cart-item-image">
                        <img src="${firstImage}" alt="${item.title}" onerror="this.src='/img/no-image.jpg'">
                    </div>
                    <div class="cart-item-info">
                        <div class="cart-item-title">${escapeHtml(item.title)}</div>
                        <div class="cart-item-price">${formatPrice(item.price)} ₽</div>
                        <div class="cart-item-seller">Продавец: ${escapeHtml(item.seller_name)}</div>
                    </div>
                    <div class="cart-item-quantity">
                        <button class="cart-qty-minus" data-id="${item.product_id}">-</button>
                        <span class="cart-qty-value" data-id="${item.product_id}">${item.quantity}</span>
                        <button class="cart-qty-plus" data-id="${item.product_id}">+</button>
                    </div>
                    <div class="cart-item-total">${formatPrice(itemTotal)} ₽</div>
                    <button class="cart-remove" data-id="${item.product_id}">Удалить</button>
                </div>
            `;
        }
        
        cartList.innerHTML = html;
        if (cartTotal) cartTotal.textContent = formatPrice(total);
        
        document.querySelectorAll('.cart-qty-minus').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const productId = parseInt(btn.dataset.id);
                const item = cartItems.find(i => i.product_id === productId);
                if (item && item.quantity > 1) {
                    await updateCartQuantity(productId, item.quantity - 1);
                    openCartModal();
                }
            });
        });
        
        document.querySelectorAll('.cart-qty-plus').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const productId = parseInt(btn.dataset.id);
                const item = cartItems.find(i => i.product_id === productId);
                if (item) {
                    await updateCartQuantity(productId, item.quantity + 1);
                    openCartModal();
                }
            });
        });
        
        document.querySelectorAll('.cart-remove').forEach(btn => {
            btn.addEventListener('click', async () => {
                const productId = parseInt(btn.dataset.id);
                await updateCartQuantity(productId, 0);
                openCartModal();
            });
        });
    }
    
    modal.style.display = 'flex';
}


async function loadFavorites() {
    if (!currentUser) return;
    
    try {
        const response = await fetch('/api/favorites', {
            headers: { 'user-id': currentUser.id }
        });
        const result = await response.json();
        
        if (result.success) {
            favoritesIds.clear();
            result.data.forEach(item => {
                favoritesIds.add(item.product_id);
            });
            updateFavoritesCount();
        }
    } catch (error) {
        console.error('Ошибка загрузки избранного:', error);
    }
}

async function toggleFavorite(productId, buttonElement) {
    if (!currentUser) {
        window.location.href = '/login/login.html';
        return;
    }
    
    const isFavorite = favoritesIds.has(productId);
    
    try {
        if (isFavorite) {
            const response = await fetch(`/api/favorites/${productId}`, {
                method: 'DELETE',
                headers: { 'user-id': currentUser.id }
            });
            
            if (response.ok) {
                favoritesIds.delete(productId);
                updateButtonFavoriteState(buttonElement, false);
                updateFavoritesCount();
                showNotification('Товар удален из избранного');
            }
        } else {
            const response = await fetch('/api/favorites', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: currentUser.id, productId })
            });
            
            if (response.ok) {
                favoritesIds.add(productId);
                updateButtonFavoriteState(buttonElement, true);
                updateFavoritesCount();
                showNotification('Товар добавлен в избранное');
            }
        }
    } catch (error) {
        console.error('Ошибка:', error);
    }
}


async function openFavoritesModal() {
    if (!currentUser) {
        window.location.href = '/login/login.html';
        return;
    }
    
    const modal = document.getElementById('favoritesModal');
    const favoritesList = document.getElementById('favoritesList');
    
    if (!modal) return;
    
    await loadFavorites();
    
    if (favoritesIds.size === 0) {
        favoritesList.innerHTML = '<div class="empty-favorites">Избранное пусто</div>';
    } else {
        favoritesList.innerHTML = '<div class="favorites-grid"></div>';
        const grid = favoritesList.querySelector('.favorites-grid');
        
        for (const productId of favoritesIds) {
            try {
                const response = await fetch(`/api/products/${productId}`);
                const result = await response.json();
                
                if (result.success) {
                    const product = result.data;
                    const firstImage = product.images && product.images.length > 0 
                        ? product.images[0] 
                        : '/img/no-image.jpg';
                    
                    const card = document.createElement('div');
                    card.className = 'favorite-card';
                    card.innerHTML = `
                        <div class="favorite-card-image">
                            <img src="${firstImage}" alt="${product.title}" onerror="this.src='/img/no-image.jpg'">
                        </div>
                        <div class="favorite-card-info">
                            <div class="favorite-card-title">${escapeHtml(product.title)}</div>
                            <div class="favorite-card-price">${formatPrice(product.price)} ₽</div>
                            <div class="favorite-card-seller">Продавец: ${escapeHtml(product.company_name || product.seller_username)}</div>
                        </div>
                        <div class="favorite-card-actions">
                            <button class="favorite-add-cart" data-id="${product.id}">В корзину</button>
                            <button class="favorite-remove" data-id="${product.id}">Удалить</button>
                        </div>
                    `;
                    grid.appendChild(card);
                }
            } catch (error) {
                console.error('Ошибка:', error);
            }
        }
        
        document.querySelectorAll('.favorite-add-cart').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const productId = parseInt(btn.dataset.id);
                const product = (await fetch(`/api/products/${productId}`).then(r => r.json())).data;
                await addToCart(productId, product.price, 1);
                openFavoritesModal();
            });
        });
        
        document.querySelectorAll('.favorite-remove').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const productId = parseInt(btn.dataset.id);
                const buttonElement = document.querySelector(`.favorite-btn[data-id="${productId}"]`);
                await toggleFavorite(productId, buttonElement);
                openFavoritesModal();
            });
        });
    }
    
    modal.style.display = 'flex';
}


function updateFavoritesCount() {
    const countElement = document.getElementById('favoritesCount');
    if (countElement) {
        countElement.textContent = favoritesIds.size;
    }
}

function updateButtonFavoriteState(button, isFavorite) {
    if (!button) return;
    
    const svg = button.querySelector('svg');
    if (svg) {
        svg.setAttribute('fill', isFavorite ? '#ffd700' : 'none');
    }
    button.classList.toggle('active', isFavorite);
}


function updatePagination(pagination) {
    const paginationContainer = document.getElementById('pagination');
    if (!paginationContainer) return;
    
    if (pagination.pages <= 1) {
        paginationContainer.innerHTML = '';
        return;
    }
    
    let html = '<div class="pagination-controls">';
    
    if (pagination.page > 1) {
        html += `<button class="page-btn" data-page="${pagination.page - 1}">Назад</button>`;
    }
    
    const startPage = Math.max(1, pagination.page - 2);
    const endPage = Math.min(pagination.pages, pagination.page + 2);
    
    for (let i = startPage; i <= endPage; i++) {
        html += `<button class="page-btn ${i === pagination.page ? 'active' : ''}" data-page="${i}">${i}</button>`;
    }
    
    if (pagination.page < pagination.pages) {
        html += `<button class="page-btn" data-page="${pagination.page + 1}">Вперед</button>`;
    }
    
    html += '</div>';
    paginationContainer.innerHTML = html;
    
    document.querySelectorAll('.page-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            currentFilters.page = parseInt(btn.dataset.page);
            loadProducts();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    });
}


function setupEventListeners() {
    const filterToggleBtn = document.getElementById('filterToggleBtn');
    const filtersPanel = document.getElementById('filtersPanel');
    const applyFiltersBtn = document.getElementById('applyFiltersBtn');
    const resetFiltersBtn = document.getElementById('resetFiltersBtn');
    const searchInput = document.getElementById('searchInput');
    const favoritesBtn = document.getElementById('favoritesBtn');
    const cartBtn = document.getElementById('cartBtn');
    const logoutBtn = document.getElementById('logoutBtn');
    const userAvatarBtn = document.getElementById('userAvatarBtn');
    const userDropdown = document.getElementById('userDropdown');
    const profileBtn = document.getElementById('profileBtn');
    
    if (filterToggleBtn && filtersPanel) {
        filterToggleBtn.addEventListener('click', () => {
            filtersPanel.classList.toggle('active');
        });
    }
    
    if (applyFiltersBtn) {
        applyFiltersBtn.addEventListener('click', () => {
            currentFilters.minPrice = document.getElementById('priceMin')?.value || '';
            currentFilters.maxPrice = document.getElementById('priceMax')?.value || '';
            currentFilters.brandId = document.getElementById('brandFilter')?.value || '';
            currentFilters.condition = document.getElementById('conditionFilter')?.value || '';
            currentFilters.sortBy = document.getElementById('sortBy')?.value || 'newest';
            currentFilters.page = 1;
            loadProducts();
        });
    }
    
    if (resetFiltersBtn) {
        resetFiltersBtn.addEventListener('click', () => {
            if (document.getElementById('priceMin')) document.getElementById('priceMin').value = '';
            if (document.getElementById('priceMax')) document.getElementById('priceMax').value = '';
            if (document.getElementById('brandFilter')) document.getElementById('brandFilter').value = '';
            if (document.getElementById('conditionFilter')) document.getElementById('conditionFilter').value = '';
            if (document.getElementById('sortBy')) document.getElementById('sortBy').value = 'newest';
            
            currentFilters = {
                page: 1,
                limit: 12,
                search: currentFilters.search,
                minPrice: '',
                maxPrice: '',
                brandId: '',
                condition: '',
                sortBy: 'newest'
            };
            loadProducts();
        });
    }
    
    let searchTimeout;
    if (searchInput) {
        searchInput.addEventListener('input', () => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                currentFilters.search = searchInput.value;
                currentFilters.page = 1;
                loadProducts();
            }, 500);
        });
    }
    
    if (favoritesBtn) {
        favoritesBtn.addEventListener('click', () => {
            if (!currentUser) {
                window.location.href = '/login/login.html';
                return;
            }
            openFavoritesModal();
        });
    }
    
    if (cartBtn) {
        cartBtn.addEventListener('click', () => {
            if (!currentUser) {
                window.location.href = '/login/login.html';
                return;
            }
            openCartModal();
        });
    }
    
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            localStorage.removeItem('token');
            sessionStorage.removeItem('token');
            localStorage.removeItem('user');
            sessionStorage.removeItem('user');
            window.location.href = '/';
        });
    }
    
    if (profileBtn) {
        profileBtn.addEventListener('click', (e) => {
            e.preventDefault();
            window.location.href = '/profile/profile.html';
        });
    }
    
    if (userAvatarBtn && userDropdown) {
        userAvatarBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            userDropdown.classList.toggle('active');
        });
        
        document.addEventListener('click', () => {
            userDropdown.classList.remove('active');
        });
    }
    
    document.querySelectorAll('.close-modal').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.modal').forEach(modal => {
                modal.style.display = 'none';
            });
        });
    });
    
    window.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal')) {
            e.target.style.display = 'none';
        }
    });
}


function formatPrice(price) {
    return new Intl.NumberFormat('ru-RU').format(price);
}

function formatDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU');
}

function getConditionText(condition) {
    const conditions = {
        'new': 'Новый',
        'like_new': 'Как новый',
        'good': 'Хорошее',
        'broken': 'Требует ремонта',
        'for_parts': 'На запчасти'
    };
    return conditions[condition] || condition;
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showNotification(message) {
    const notification = document.createElement('div');
    notification.className = 'notification';
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.classList.add('show');
    }, 10);
    
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}