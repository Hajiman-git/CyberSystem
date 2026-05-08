const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const productsRoutes = require('./routes/products');


const app = express();
const PORT = process.env.PORT || 3000;


app.use(cors());
app.use(express.json());

app.use(express.static(path.join(__dirname, '../Frontend')));

app.use('/api/auth', authRoutes);
app.use('/api', productsRoutes);

app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'Сервер работает' });
});


app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../Frontend/index.html'));
});



app.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}`);
    console.log(`Главная страница: http://localhost:${PORT}`);
    console.log(`Профиль: http://localhost:${PORT}/profile/profile.html`);
});