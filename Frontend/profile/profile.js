

let currentUser = null;
let allBrands = [];
let allCategories = [];
let myProducts = [];


document.addEventListener('DOMContentLoaded', async () => {
    await loadUserData();
    if (!currentUser) {
        window.location.href = '/login/login.html';
        return;
    }
    
    await loadBrands();
    await loadCategories();
    await loadMyProducts();
    await loadUserStats();
    setupEventListeners();
    updateUI();
});


async function loadUserData() {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const userJson = localStorage.getItem('user') || sessionStorage.getItem('user');
    
    if (token && userJson) {
        currentUser = JSON.parse(userJson);
    }
}


async function loadBrands() {
    try {
        const response = await fetch('/api/brands');
        const result = await response.json();
        if (result.success) {
            allBrands = result.data;
            populateBrandSelects();
        }
    } catch (error) {
        console.error('Ошибка загрузки брендов:', error);
    }
}


async function loadCategories() {
    try {
        const response = await fetch('/api/categories');
        const result = await response.json();
        if (result.success) {
            allCategories = result.data;
            populateCategorySelects();
        }
    } catch (error) {
        console.error('Ошибка загрузки категорий:', error);
    }
}


function populateBrandSelects() {
    const selects = ['productBrandId', 'editProductBrandId'];
    selects.forEach(id => {
        const select = document.getElementById(id);
        if (select) {
            select.innerHTML = '<option value="">Выберите бренд</option>';
            allBrands.forEach(brand => {
                const option = document.createElement('option');
                option.value = brand.id;
                option.textContent = brand.name;
                select.appendChild(option);
            });
        }
    });
}

function populateCategorySelects() {
    const selects = ['productCategoryId', 'editProductCategoryId'];
    selects.forEach(id => {
        const select = document.getElementById(id);
        if (select) {
            select.innerHTML = '<option value="">Выберите категорию</option>';
            allCategories.forEach(cat => {
                const option = document.createElement('option');
                option.value = cat.id;
                option.textContent = cat.name;
                select.appendChild(option);
            });
        }
    });
}


async function loadMyProducts() {
    const container = document.getElementById('myProductsList');
    if (!container) return;
    
    container.innerHTML = '<div class="loading-spinner">Загрузка ваших товаров...</div>';
    
    try {
        const response = await fetch('/api/my-products', {
            headers: { 'user-id': currentUser.id }
        });
        const result = await response.json();
        
        if (result.success) {
            myProducts = result.data;
            renderMyProducts();
        } else {
            container.innerHTML = '<div class="empty-products">Ошибка загрузки товаров</div>';
        }
    } catch (error) {
        console.error('Ошибка:', error);
        container.innerHTML = '<div class="empty-products">Ошибка загрузки товаров</div>';
    }
}




function renderMyProducts() {
    const container = document.getElementById('myProductsList');
    
    if (myProducts.length === 0) {
        container.innerHTML = '<div class="empty-products">У вас пока нет товаров. Добавьте первый!</div>';
        return;
    }
    
    container.innerHTML = '';
    
    myProducts.forEach(product => {
        const firstImage = product.images && product.images.length > 0 ? product.images[0] : '/img/no-image.jpg';
        
        const card = document.createElement('div');
        card.className = 'seller-product-card';
        card.innerHTML = `
            <div class="seller-product-image">
                <img src="${firstImage}" alt="${product.title}" onerror="this.src='/img/no-image.jpg'">
            </div>
            <div class="seller-product-info">
                <h4>${escapeHtml(product.title)}</h4>
                <div class="seller-product-price">${formatPrice(product.price)} ₽</div>
                <div class="seller-product-stats">
                    <span class="stat-item">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                            <circle cx="12" cy="12" r="3"/>
                        </svg>
                        ${product.views || 0}
                    </span>
                    <span class="stat-item">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                        </svg>
                        ${product.in_favorites_count || 0}
                    </span>
                    <span class="stat-item">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="9" cy="21" r="1"/>
                            <circle cx="20" cy="21" r="1"/>
                            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
                        </svg>
                        ${product.in_cart_count || 0}
                    </span>
                    <span class="stat-item">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                            <line x1="16" y1="2" x2="16" y2="6"/>
                            <line x1="8" y1="2" x2="8" y2="6"/>
                            <line x1="3" y1="10" x2="21" y2="10"/>
                            <path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>
                        </svg>
                        ${formatDate(product.created_at)}
                    </span>
                </div>
            </div>
            <div class="seller-product-actions">
                <button class="btn-edit-product" data-id="${product.id}">Редактировать</button>
                <button class="btn-delete-product" data-id="${product.id}">Удалить</button>
            </div>
        `;
        
        const editBtn = card.querySelector('.btn-edit-product');
        editBtn.addEventListener('click', () => openEditModal(product.id));
        
        const deleteBtn = card.querySelector('.btn-delete-product');
        deleteBtn.addEventListener('click', () => confirmDeleteProduct(product.id));
        
        container.appendChild(card);
    });
}


async function loadUserStats() {
    try {
        const response = await fetch(`/api/users/${currentUser.id}`, {
            headers: { 'user-id': currentUser.id }
        });
        const result = await response.json();
        
        if (result.success) {
            document.getElementById('profileRating').textContent = result.data.rating || 0;
            document.getElementById('profileDeals').textContent = result.data.completed_deals || 0;
        }
    } catch (error) {
        console.error('Ошибка загрузки статистики:', error);
    }
}


function updateUI() {
    if (!currentUser) return;
    
    document.getElementById('profileName').textContent = currentUser.full_name || currentUser.user_name;
    document.getElementById('profileAvatar').textContent = (currentUser.user_name || 'U').charAt(0).toUpperCase();
    
    let typeText = '';
    switch (currentUser.user_type) {
        case 'business': typeText = 'Юридическое лицо'; break;
        case 'ip': typeText = 'Индивидуальный предприниматель'; break;
        default: typeText = 'Физическое лицо'; break;
    }
    document.getElementById('profileType').textContent = typeText;
    
    document.getElementById('settingsUsername').value = currentUser.user_name;
    document.getElementById('settingsEmail').value = currentUser.email || '';
    document.getElementById('settingsPhone').value = currentUser.phone || '';
    document.getElementById('settingsBio').value = currentUser.bio || '';
    
    const userNameDisplay = document.getElementById('userNameDisplay');
    const userTypeBadge = document.getElementById('userTypeBadge');
    const userAvatarPlaceholder = document.getElementById('userAvatarPlaceholder');
    
    if (userNameDisplay) userNameDisplay.textContent = currentUser.user_name;
    if (userAvatarPlaceholder) userAvatarPlaceholder.textContent = (currentUser.user_name || 'U').charAt(0).toUpperCase();
    
    let typeClass = '';
    let typeLabel = '';
    switch (currentUser.user_type) {
        case 'business':
            typeClass = 'badge-gold';
            typeLabel = 'Компания';
            break;
        case 'ip':
            typeClass = 'badge-silver';
            typeLabel = 'ИП';
            break;
        default:
            typeClass = 'badge-bronze';
            typeLabel = 'Физ. лицо';
            break;
    }
    if (userTypeBadge) {
        userTypeBadge.textContent = typeLabel;
        userTypeBadge.className = `user-type-badge ${typeClass}`;
    }
}


async function addProduct(formData) {
    try {
        const response = await fetch('/api/products', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId: currentUser.id,
                ...formData
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showNotification('Товар успешно добавлен');
            document.getElementById('addProductForm').reset();
            await loadMyProducts();
            switchTab('products');
        } else {
            showNotification(result.error || 'Ошибка добавления товара', 'error');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка добавления товара', 'error');
    }
}


async function openEditModal(productId) {
    const product = myProducts.find(p => p.id === productId);
    if (!product) return;
    
    const response = await fetch(`/api/products/${productId}`);
    const result = await response.json();
    
    if (!result.success) {
        showNotification('Ошибка загрузки данных товара', 'error');
        return;
    }
    
    const fullProduct = result.data;
    
    document.getElementById('editProductId').value = productId;
    document.getElementById('editProductTitle').value = fullProduct.title;
    document.getElementById('editProductPrice').value = fullProduct.price;
    document.getElementById('editProductBrandId').value = fullProduct.brand_id;
    document.getElementById('editProductCategoryId').value = fullProduct.category_id;
    document.getElementById('editProductCondition').value = fullProduct.condition;
    document.getElementById('editProductYear').value = fullProduct.year_of_manufacture || '';
    document.getElementById('editProductDescription').value = fullProduct.description || '';
    document.getElementById('editProductImages').value = (fullProduct.images || []).join(', ');
    
    const modal = document.getElementById('editProductModal');
    modal.style.display = 'flex';
}


async function updateProduct(productId, formData) {
    try {
        const response = await fetch(`/api/products/${productId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId: currentUser.id,
                ...formData
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showNotification('Товар успешно обновлен');
            document.getElementById('editProductModal').style.display = 'none';
            await loadMyProducts();
        } else {
            showNotification(result.error || 'Ошибка обновления товара', 'error');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка обновления товара', 'error');
    }
}

async function confirmDeleteProduct(productId) {
    if (confirm('Вы уверены, что хотите удалить этот товар? Это действие нельзя отменить.')) {
        try {
            const response = await fetch(`/api/products/${productId}`, {
                method: 'DELETE',
                headers: { 'user-id': currentUser.id }
            });
            
            const result = await response.json();
            
            if (result.success) {
                showNotification('Товар успешно удален');
                await loadMyProducts();
            } else {
                showNotification(result.error || 'Ошибка удаления товара', 'error');
            }
        } catch (error) {
            console.error('Ошибка:', error);
            showNotification('Ошибка удаления товара', 'error');
        }
    }
}


async function updateProfile(settings) {
    try {
        const response = await fetch(`/api/users/${currentUser.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId: currentUser.id,
                ...settings
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showNotification('Настройки сохранены');
            if (result.user) {
                currentUser = { ...currentUser, ...result.user };
                localStorage.setItem('user', JSON.stringify(currentUser));
                sessionStorage.setItem('user', JSON.stringify(currentUser));
                updateUI();
            }
        } else {
            showNotification(result.error || 'Ошибка сохранения настроек', 'error');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка сохранения настроек', 'error');
    }
}


function switchTab(tabName) {
    document.querySelectorAll('.profile-tab').forEach(tab => {
        tab.classList.remove('active');
    });
    document.querySelectorAll('.profile-nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    document.getElementById(`tab-${tabName}`).classList.add('active');
    document.querySelector(`.profile-nav-btn[data-tab="${tabName}"]`).classList.add('active');
    
    if (tabName === 'products') {
        loadMyProducts();
    }
}


function setupEventListeners() {
    document.querySelectorAll('.profile-nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;
            if (tab) switchTab(tab);
        });
    });
    
    const addForm = document.getElementById('addProductForm');
    if (addForm) {
        addForm.addEventListener('submit', (e) => {
            e.preventDefault();
            
            const images = document.getElementById('productImages').value
                .split(',')
                .map(s => s.trim())
                .filter(s => s);
            
            const specs = {};
            if (document.getElementById('specRam').value) specs.ram_gb = parseInt(document.getElementById('specRam').value);
            if (document.getElementById('specStorage').value) specs.storage_gb = parseInt(document.getElementById('specStorage').value);
            if (document.getElementById('specColor').value) specs.color = document.getElementById('specColor').value;
            if (document.getElementById('specProcessor').value) specs.processor = document.getElementById('specProcessor').value;
            if (document.getElementById('specScreen').value) specs.screen_size_inches = parseFloat(document.getElementById('specScreen').value);
            if (document.getElementById('specBattery').value) specs.battery_mah = parseInt(document.getElementById('specBattery').value);
            
            const formData = {
                title: document.getElementById('productTitle').value,
                price: parseFloat(document.getElementById('productPrice').value),
                brandId: parseInt(document.getElementById('productBrandId').value),
                categoryId: parseInt(document.getElementById('productCategoryId').value),
                condition: document.getElementById('productCondition').value,
                year_of_manufacture: document.getElementById('productYear').value ? parseInt(document.getElementById('productYear').value) : null,
                warranty_months: document.getElementById('productWarranty').value ? parseInt(document.getElementById('productWarranty').value) : 0,
                description: document.getElementById('productDescription').value,
                images: images,
                specs: specs
            };
            
            addProduct(formData);
        });
    }
    
    const editForm = document.getElementById('editProductForm');
    if (editForm) {
        editForm.addEventListener('submit', (e) => {
            e.preventDefault();
            
            const productId = document.getElementById('editProductId').value;
            const images = document.getElementById('editProductImages').value
                .split(',')
                .map(s => s.trim())
                .filter(s => s);
            
            const formData = {
                title: document.getElementById('editProductTitle').value,
                price: parseFloat(document.getElementById('editProductPrice').value),
                brandId: parseInt(document.getElementById('editProductBrandId').value),
                categoryId: parseInt(document.getElementById('editProductCategoryId').value),
                condition: document.getElementById('editProductCondition').value,
                year_of_manufacture: document.getElementById('editProductYear').value ? parseInt(document.getElementById('editProductYear').value) : null,
                description: document.getElementById('editProductDescription').value,
                images: images
            };
            
            updateProduct(productId, formData);
        });
    }
    
    const deleteBtn = document.getElementById('deleteProductBtn');
    if (deleteBtn) {
        deleteBtn.addEventListener('click', () => {
            const productId = document.getElementById('editProductId').value;
            document.getElementById('editProductModal').style.display = 'none';
            confirmDeleteProduct(productId);
        });
    }
    
    const settingsForm = document.getElementById('settingsForm');
    if (settingsForm) {
        settingsForm.addEventListener('submit', (e) => {
            e.preventDefault();
            
            const settings = {
                email: document.getElementById('settingsEmail').value,
                phone: document.getElementById('settingsPhone').value,
                bio: document.getElementById('settingsBio').value
            };
            
            updateProfile(settings);
        });
    }
    
    const addProductBtn = document.getElementById('addProductBtn');
    if (addProductBtn) {
        addProductBtn.addEventListener('click', () => {
            switchTab('add');
        });
    }
    
    const logoutBtn = document.getElementById('logoutBtn');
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

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    notification.className = 'notification';
    notification.textContent = message;
    if (type === 'error') {
        notification.style.borderColor = '#ff4444';
        notification.style.color = '#ff4444';
    }
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.classList.add('show');
    }, 10);
    
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}