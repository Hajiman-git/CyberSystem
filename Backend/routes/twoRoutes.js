const express = require('express');
const router = express.Router();
const pool = require('../db');

router.get('/bib', async(req, res) =>{

    try{
        res.json('bib')
    }
    catch(error){
        console.error(error);
        res.status(500).json({error: `Ошибка со стороны сервера`})
    }

});

module.exports = router;