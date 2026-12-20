const jwt = require('jsonwebtoken');
const User = require('../models/user');
const config = require('../config/database');
const handle = require('./handle');

const COOKIE = 'nmdb_token';
const WEEK = 7 * 24 * 60 * 60;
const cookieOptions = { httpOnly: true, secure: true, sameSite: 'strict', path: '/nmdb/api' };

const readCookie = (req) => {
    const found = (req.headers.cookie || '').split(';')
        .map((part) => part.trim())
        .find((part) => part.startsWith(COOKIE + '='));
    return found ? found.slice(COOKIE.length + 1) : null;
};

// The website sends the token in a header for the profile only. For every other
// request it relies on the cookie set at login.
const readToken = (req) => {
    const header = req.headers.authorization || '';
    return header.startsWith('JWT ') ? header.slice(4) : readCookie(req);
};

const findUser = async (req) => {
    const token = readToken(req);
    if (!token) return null;
    let payload;
    try {
        payload = jwt.verify(token, config.secret, { algorithms: ['HS256'] });
    } catch (err) {
        return null;
    }
    return User.findById(payload._id).select('-password');
};

module.exports.isAdmin = (user) => (config.adminIds || []).includes(user.id);

module.exports.logIn = (res, user) => {
    const token = jwt.sign({ _id: user.id }, config.secret, { algorithm: 'HS256', expiresIn: WEEK });
    res.cookie(COOKIE, token, { ...cookieOptions, maxAge: WEEK * 1000 });
    return token;
};

module.exports.requireLogin = handle(async (req, res, next) => {
    req.user = await findUser(req);
    if (req.user) return next();
    res.clearCookie(COOKIE, cookieOptions);
    res.status(401).json({ success: false, msg: 'Please log in' });
});

module.exports.requireAdmin = [module.exports.requireLogin, (req, res, next) => {
    if (module.exports.isAdmin(req.user)) return next();
    res.status(403).json({ success: false, msg: 'Not allowed' });
}];

// For addresses that end with a user id: people can change only their own account.
module.exports.requireSelf = [module.exports.requireLogin, (req, res, next) => {
    if (req.user.id === req.params.id) return next();
    res.status(403).json({ success: false, msg: 'Not allowed' });
}];
