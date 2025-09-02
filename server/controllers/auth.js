const crypto = require('crypto');

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Resend = require('resend').Resend;
const { validationResult } = require('express-validator');

const User = require('../models/user');

const resend = new Resend(process.env.RESEND_API_KEY);


exports.postLogin = (req, res, next) => {
  const email = req.body.email;
  const password = req.body.password;

  const errors = validationResult(req);
  console.log(errors.array())
  if (!errors.isEmpty()) {
    return res.status(422).json({
      path: '/login',
      pageTitle: 'Login',
      errorMessage: errors.array()[0].msg,
      oldInput: {
        email: email,
        password: password
      },
      validationErrors: errors.array()
    });
  }

  User.findOne({ email: email })
    .then(user => {
      if (!user) {
        return res.status(422).json({
          path: '/login',
          pageTitle: 'Login',
          errorMessage: 'Invalid email.',
          oldInput: {
            email: email,
            password: password
          },
          validationErrors: [{ path: 'email' }]
        });
      }

      bcrypt
      .compare(password, user.password)
      .then(doMatch => {
        if (doMatch) {
            const token = jwt.sign({
                    userId: user._id
                },
                process.env.JWT_SECRET,
                { expiresIn: '1h' }
            );
            return res.status(200).json({ token: token, message: 'Loggedin successfully.' });
        }

        return res.status(422).json({
          path: '/login',
          pageTitle: 'Login',
          errorMessage: 'Invalid password.',
          oldInput: {
            email: email,
            password: password
          },
          validationErrors: [{ path: 'password' }]
        });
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

exports.postSignup = (req, res, next) => {
    const email = req.body.email;
    const password = req.body.password;

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(422).json({
            path: '/signup',
            pageTitle: 'Signup',
            errorMessage: errors.array()[0].msg,
            oldInput: {
                email: email,
                password: password,
                confirmPassword: req.body.confirmPassword
            },
            validationErrors: errors.array()
        });
    }

    bcrypt
        .hash(password, 12)
        .then(hashedPassword => {
        const user = new User({
            email: email,
            password: hashedPassword,
            cart: { items: [] }
        });
        return user.save();
    })
    .then(result => {
        res.status(200).json({
            message: 'User created!'
        });

        return resend.emails.send({
            to: [ email ],
            from: 'Node-Shop <onboarding@resend.dev>',
            subject: 'Welcome to Our App!',
            html: '<h1>Hello!</h1><p>Thanks for signing up!</p>'
        }).then(response => {
            console.log('Email sent:', response);
        }).catch(error => {
            console.error('Email send failed:', error);
        });
    })
    .catch(err => {
      const error = new Error(err);
      error.httpStatusCode = 500;
      return next(error);
    })
    .catch(err => {
      const error = new Error(err);
      error.httpStatusCode = 500;
      return next(error);
    });
};

exports.postReset = (req, res, next) => {
    const email = req.body.email;
    crypto.randomBytes(32, (err, buffer) => {
        if (err) {
            return res.status(500).json({ message: 'An error happen creating the token.' });
        }

        const token = buffer.toString('hex');
        User.findOne({ email: email })
        .then(user => {
            if (!user) {
                return res.status(404).json({ message: 'No account with that email found.' });
            }

            user.resetToken = token;
            user.resetTokenExpiration = Date.now() + 3600000;
            return user.save();
        })
        .then(result => {
            res.status(200).json({ message: 'Email found, you shortly receive an email containing a reset password link.' });
            resend.emails.send({
                to: [ email ],
                from: 'Node-Shop <onboarding@resend.dev>',
                subject: 'Password Reset',
                html: `
                <p>You requested password reset<p/>
                <p>Click this <a href="http://localhost:8080/reset/${token}">link</a> to set a new password.
                `
            }).then(response => {
                console.log('Email sent:', response);
            }).catch(error => {
                console.error('Email send failed:', error);
            });
        })
        .catch(err => {
            const error = new Error(err);
            error.httpStatusCode = 500;
            return next(error);
        });
    })
};

exports.getNewPassword = (req, res, next) => {
  const token = req.params.token;
  
  User.findOne({ resetToken: token, resetTokenExpiration: { $gt: Date.now() } })
  .then(user => {
    if (!user) {
        return res.status(404).json({ message: 'No account found.' });
    }
    res.redirect(`http://127.0.0.1:5500/Client/auth/new-password.html?token=${token}&userId=${user._id.toString()}`);
  })
  .catch(err => {
    const error = new Error(err);
    error.httpStatusCode = 500;
    return next(error);
  });
};

exports.postNewPassword = (req, res, next) => {
  const password = req.body.password;
  const userId = req.body.userId;
  const passwordToken = req.body.passwordToken;
  
  if (!passwordToken || !userId || !password) {
    return res.status(400).json({ message: 'Invalid or missing data.' });
  }

  let resetUser;


  User.findOne({
    _id: userId,
    resetToken: passwordToken,
    resetTokenExpiration: { $gt: Date.now() }
  })
  .then(user => {
    resetUser = user;
    
    return bcrypt.hash(password, 12)
  })
  .then(hashedPassword => {
    resetUser.password = hashedPassword;
    resetUser.resetToken = undefined;
    resetUser.resetTokenExpiration = undefined;
    return resetUser.save();
  })
  .then(result => {
    res.status(200).json({ redirectUrl: 'http://127.0.0.1:5500/Client/auth/login.html' });
    
    resend.emails.send({
      to: [ resetUser.email ],
      from: 'Node-Shop <onboarding@resend.dev>',
      subject: 'Password Reset',
      html: `
      <p>Your password has been reset<p/>
      `
    })
    .then(response => {
      console.log('Email sent:', response);
    })
    .catch(error => {
      console.error('Email send failed:', error);
    });
  })
  .catch(err => {
    const error = new Error(err);
    error.httpStatusCode = 500;
    return next(error);
  });
};