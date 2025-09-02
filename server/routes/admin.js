const express = require('express');
const { body } = require('express-validator');

const adminController = require('../controllers/admin');
const isAuth = require('../middleware/is-auth');

const router = express.Router();


// /admin/products => GET
router.get('/products', isAuth, adminController.getProducts);

// /admin/products/productId => GET
router.get('/products/:productId', isAuth, adminController.getProductById);

// /admin/add-product => POST
router.post('/add-product',
    [
        body('title')
        .isString()
        .isLength({min: 3})
        .trim(),
        body('price')
        .isFloat(),
        body('description')
        .isLength({min: 5, max: 400})
        .trim(),
    ],
    isAuth,
    adminController.postAddProduct
);

router.put('/edit-product/:productId',
    [
        body('title')
        .isString()
        .isLength({min: 3})
        .trim(),
        body('price')
        .isFloat(),
        body('description')
        .isLength({min: 5, max: 400})
        .trim(),
    ],
    isAuth, 
    adminController.putEditProduct
);

router.delete('/product/:productId', isAuth, adminController.deleteProduct);

module.exports = router;
