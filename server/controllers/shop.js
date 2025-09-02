const fs = require('fs');
const path = require('path');

const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

const PDFDocument = require('pdfkit');

const Product = require('../models/product');
const Order = require('../models/order');

const ITEMS_PER_PAGE = 2;

exports.getProducts = (req, res, next) => {
  const page = +req.query.page || 1;
  let isAuthenticate = false;
  if (req.user) {
      isAuthenticate = !!req.user;
  }

  let totalItems;

  Product.find().countDocuments()
  .then(numProducts => {
    totalItems = numProducts;
    return Product.find()
      .skip((page - 1) * ITEMS_PER_PAGE)
      .limit(ITEMS_PER_PAGE);
  })
  .then(products => {
    res.status(200).json({
      prods: products,
      pageTitle: 'All Products',
      path: '/products',
      loggedInUser: req.user,
      userId: req.userId,
      isAuthenticated: isAuthenticate,
      currentPage: page,
      hasNextPage: ITEMS_PER_PAGE * page < totalItems,
      hasPreviousPage: page > 1,
      nextPage: page + 1,
      previousPage: page - 1,
      lastPage: Math.ceil(totalItems / ITEMS_PER_PAGE)
    });
  })
  .catch(err => {
    const error = new Error(err);
    error.httpStatusCode = 500;
    return next(error);
  });
};

exports.getProduct = (req, res, next) => {
  const prodId = req.params.productId;
  let isAuthenticated = false;
  if (req.user) {
    isAuthenticated = !!req.user;
  }

  Product.findById(prodId)
    .then(product => {
      res.status(200).json({
        product: product,
        pageTitle: product.title,
        path: '/products',
        loggedInUser: req.user,
        isAuthenticated
      });
    })
    .catch(err => {
      const error = new Error(err);
      error.httpStatusCode = 500;
      return next(error);
    });
};

exports.getCart = (req, res, next) => {
    let isAuthenticated = false;
    if (req.user) {
        isAuthenticated = !!req.user;
    }

    req.user
        .populate('cart.items.productId')
        .then(user => {
            const products = user.cart.items;
            res.status(200).json({
                path: '/cart',
                pageTitle: 'Your Cart',
                products: products,
                isAuthenticated
            });
        })
        .catch(err => {
            const error = new Error(err);
            error.httpStatusCode = 500;
            return next(error);
        });
};

exports.postCart = (req, res, next) => {
  const prodId = req.body.productId;
  Product.findById(prodId)
    .then(product => {
      return req.user.addToCart(product);
    })
    .then(result => {
      console.log(result);
      return res.json({ message: 'Product added to cart successfully.' });
    })
    .catch(err => {
      const error = new Error(err);
      error.httpStatusCode = 500;
      return next(error);
    });
};

exports.postCartDeleteProduct = (req, res, next) => {
  const prodId = req.body.productId;
  req.user
    .removeFromCart(prodId)
    .then(result => {
      return res.json({ message: 'Product deleted from cart successfully.' });
    })
    .catch(err => {
      const error = new Error(err);
      error.httpStatusCode = 500;
      return next(error);
    });
};

exports.getCheckout = (req, res, next) => {
    let products;
    let total = 0;
    req.user
        .populate('cart.items.productId')
        .then(user => {
            products = user.cart.items;
            products.forEach(p => {
                total += p.quantity * p.productId.price;
            });

            return stripe.checkout.sessions.create({
                payment_method_types: ['card'],
                line_items: products.map(product => {
                return {
                    price_data: {
                    currency: 'gbp',
                    product_data: {
                        name: product.productId.title,
                        description: product.productId.description
                    },
                    unit_amount: product.productId.price * 100
                    },
                    quantity: product.quantity
                };
            }),
            mode: 'payment',
            success_url: 'http://127.0.0.1:5500/Client/shop/checkout-success.html',
            cancel_url: 'http://127.0.0.1:5500/Client/shop/cart.html'
        })
    })
    .then(session => {
      console.log(session)
      res.json({
        path: '/checkout',
        pageTitle: 'Checkout',
        products: products,
        total: total,
        sessionId: session.id
      });
    })
    .catch(err => {
      const error = new Error(err);
      error.httpStatusCode = 500;
      return next(error);
    });
};

exports.getCheckoutSuccess = (req, res, next) => {
  req.user
    .populate('cart.items.productId')
    .then(user => {
      const products = user.cart.items.map(i => {
        return { quantity: i.quantity, product: { ...i.productId._doc } };
      });
      const order = new Order({
        user: {
          email: req.user.email,
          userId: req.user
        },
        products: products
      });
      return order.save();
    })
    .then(result => {
      return req.user.clearCart();
    })
    .then(() => {
      return res.json({ message: 'Order placed successfully' });
    })
    .catch(err => {
      const error = new Error(err);
      error.httpStatusCode = 500;
      return next(error);
    });
};

exports.getOrders = (req, res, next) => {
    let isAuthenticated = false;
    if (req.user) {
        isAuthenticated = !!req.user;
    }

    Order.find({ 'user.userId': req.user._id })
        .then(orders => {
        res.status(200).json({
            path: '/orders',
            pageTitle: 'Your Orders',
            orders: orders,
            isAuthenticated
        });
    })
    .catch(err => {
      const error = new Error(err);
      error.httpStatusCode = 500;
      return next(error);
    });
};

exports.getInvoice = (req, res, next) => {
  const orderId = req.params.orderId;
  Order.findById(orderId).then(order => {
    if (!order) {
      return next(new Error('No order found.'));
    }

    if (order.user.userId.toString() !== req.user._id.toString()) {
      return next(new Error('Unauthorized'));
    }

    const invoiceName = 'invoice-' + orderId + '.pdf';
    const invoicePath = path.join('invoices', invoiceName);
  
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline; filename="' + invoiceName + '"');
    const pdfDoc = new PDFDocument({ margin: 50 });
    pdfDoc.pipe(fs.createWriteStream(invoicePath));
    pdfDoc.pipe(res);

    // 📄 Write multiple lines into the PDF
    pdfDoc.fontSize(20).text('Invoice', { underline: true });
    pdfDoc.moveDown();

    pdfDoc.fontSize(14).text(`Order ID: ${orderId}`);
    pdfDoc.text(`Customer Email Address: ${order.user.email || 'Unknown'}`);
    pdfDoc.text(`Date: ${new Date().toLocaleDateString()}`);
    pdfDoc.moveDown();

    pdfDoc.text('Items:', { underline: true });
    pdfDoc.moveDown(0.5);

    // Loop through products and render each with image and details    
    // Product listing
    order.products.forEach(p => {
      const boxX = pdfDoc.x;
      const boxY = pdfDoc.y;
      const boxWidth = pdfDoc.page.width - pdfDoc.page.margins.left - pdfDoc.page.margins.right;
      const boxHeight = 130;

      // Simulate shadow with a slightly offset gray rectangle
      pdfDoc
        .save()
        .fillColor('#cccccc')
        .rect(boxX + 3, boxY + 3, boxWidth, boxHeight)
        .fill()
        .restore();

      // Draw main white box with border
      pdfDoc
        .save()
        .fillColor('#ffdfff')
        .strokeColor('#999999')
        .lineWidth(1)
        .rect(boxX, boxY, boxWidth, boxHeight)
        .fillAndStroke()
        .restore();

      // Text inside box
      const textX = boxX + 10;
      const textY = boxY + 10;

      pdfDoc.fillColor('black').fontSize(12).text(
        `${p.product.title} - ${p.quantity} x $${p.product.price}`,
        textX,
        textY,
        {
          width: boxWidth - 120,
          continued: false
        }
      );

      // Image inside box (to the right of the text)
      if (p.product.imageUrl) {
        try {
          pdfDoc.image(p.product.imageUrl, boxX + boxWidth - 170, boxY + 5, {
            fit: [150, 150]
          });
        } catch (err) {
          pdfDoc.fontSize(10).fillColor('red').text('[Image missing]', boxX + boxWidth - 90, boxY + 30);
        }
      }

      // Move below box
      pdfDoc.moveDown(6);
      pdfDoc.y = boxY + boxHeight + 10; // manually advance position
    });

    pdfDoc.text('-------------');
    const totalPrice = order.products.reduce((sum, p) => sum + p.quantity * p.product.price, 0);
    pdfDoc.text(`Total Price: $${totalPrice.toFixed(2)}`, {
      bold: true
    });

    pdfDoc.end();
    
    
    // const file = fs.createReadStream(invoicePath);
    // file.pipe(res)
  })
  .catch(err => {
    const error = new Error(err);
    error.httpStatusCode = 500;
    return next(error);
  });
};
