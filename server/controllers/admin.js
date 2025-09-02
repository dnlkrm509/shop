const { validationResult } = require('express-validator');
const fileHelper = require('../util/file');

const Product = require('../models/product');


exports.postAddProduct = (req, res, next) => {
  const title = req.body.title;
  let imageUrl = req.file.path.replace(/\\/g, '/');
  const price = req.body.price;
  const description = req.body.description;

  if (!imageUrl) {
      const error = new Error('No file picked');
      error.statusCode = 422;
      throw error;
  }

  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
        message: 'Validation failed.',
        errors: errors.array()
    });
  }

  const product = new Product({
    title: title,
    price: price,
    description: description,
    imageUrl: imageUrl,
    userId: req.user
  });
  product
    .save()
    .then(result => {
      // console.log(result);
      console.log('Created Product');
      res.status(201).json({ message: 'Product created successfully', resource: result });
    })
    .catch(err => {
      const error = new Error(err);
      error.httpStatusCode = 500;
      return next(error);
    });
};

exports.getProducts = (req, res, next) => {
    let isAuthenticated = false;
    if (req.user) {
        isAuthenticated = !!req.user;
    }
    Product.find({ userId: req.user._id })
        .then(products => {
            res.json({
                pageTitle: 'Admin Products',
                path: '/admin/products',
                prods: products,
                isAuthenticated
            })
        })
        .catch(err => {
            const error = new Error(err);
            error.httpStatusCode = 500;
            return next(error);
        });
};

exports.getProductById = (req, res, next) => {
  const productId = req.params.productId;
  
  Product.findById(productId)
    .then(product => {
      if (!product) {
        return res.status(404).json({ message: 'Product not found.' });
      }

      if (product.userId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Not authorized.' });
      }

      res.status(200).json(product);
    })
    .catch(err => {
      console.error(err);
      res.status(500).json({ message: 'Fetching product failed.' });
    });
};

exports.putEditProduct = (req, res, next) => {
  const prodId = req.params.productId;
  const updatedTitle = req.body.title;
  const updatedPrice = req.body.price;
  let updatedImage = req.body.image;
  const updatedDesc = req.body.description;
  
  if (req.file) {
        updatedImage = req.file.path.replace(/\\/g, '/');
    }

    if (!updatedImage) {
        const error = new Error('No file picked');
        error.statusCode = 422;
        throw error;
    }

  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
            message: 'Validation failed.',
            errors: errors.array()
        });
  }

  Product.findById(prodId)
    .then(product => {
        if (!product) {
            return res.status(404).json({ message: 'Product not found.' });
        }


        if (product.userId.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Not authorized.' });
        }
        product.title = updatedTitle;
        product.price = updatedPrice;
        product.description = updatedDesc;
        if (updatedImage) {
            fileHelper.deleteFile(product.imageUrl);
            product.imageUrl = updatedImage;
        }
        return product.save()
    .then(result => {
            console.log('UPDATED PRODUCT!');
            res.status(200).json({ message: 'Product updated successfully', product: result });
        })
        .catch(err => {
            const error = new Error(err);
            error.httpStatusCode = 500;
            return next(error);
        });
    })
    .catch(err => {
      const error = new Error(err);
      error.httpStatusCode = 500;
      return next(error);
    });
};

exports.deleteProduct = (req, res, next) => {
  const prodId = req.params.productId;
  Product.findById(prodId)
  .then(product => {
    if (!product) {
      return next(new Error('Product not found.'));
    }
    fileHelper.deleteFile(product.imageUrl);
    return Product.deleteOne({ _id:prodId, userId: req.user._id });
  })
  .then(() => {
    console.log('DESTROYED PRODUCT');
    res.status(200).json({ message: 'Product deleted.' });
  })
  .catch(err => {
    res.status(500).json({ message: 'Deleting product failed.' });
  });
};
