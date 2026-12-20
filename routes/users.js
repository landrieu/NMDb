const router = require('express').Router();
const bcrypt = require('bcryptjs');
const User = require('../models/user');
const handle = require('../lib/handle');
const limit = require('../lib/limit');
const updateRatings = require('../lib/ratings');
const { requireLogin, requireSelf, logIn } = require('../lib/auth');
const { text, likedMovies, ratedMovies } = require('../lib/clean');

// What logged-in people can see of each other: no email, birth date or password.
const PUBLIC_FIELDS = 'name username registrationDate lastConnection description likedMovies ratedMovies placesSeen placesToSee';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const failedLogins = limit(10, 15);
const registrations = limit(20, 60);

// Compared when the username doesn't exist, so both cases take as long.
const NO_USER_HASH = bcrypt.hashSync('no such user', 10);

const saveRatings = async (user, ratings) => {
    const saved = await User.findOneAndUpdate({ _id: user._id }, { $set: { ratedMovies: ratings } });
    await updateRatings(saved.ratedMovies, ratings);
};

const email = (value) => text(value).trim().toLowerCase();

router.post('/register', handle(async (req, res) => {
    const password = text(req.body.password, 1000);
    const user = {
        name: text(req.body.name, 100).trim(),
        email: email(req.body.email),
        username: text(req.body.username, 50).trim(),
        registrationDate: new Date(),
        birthDate: null,
        description: ''
    };
    const failed = (msg) => res.json({ success: false, msg });

    if (!user.username || !EMAIL.test(user.email)) return failed('Fill the fields');
    if (password.length < 8 || Buffer.byteLength(password) > 72) {
        return failed('The password needs at least 8 characters');
    }
    if (registrations.reached('all')) return failed('Too many new accounts, try again later');
    registrations.add('all');

    if (await User.exists({ $or: [{ username: user.username }, { email: user.email }] })) {
        return failed('This username or email is already used');
    }
    user.password = await bcrypt.hash(password, 10);
    try {
        await User.create(user);
    } catch (err) {
        if (err.code === 11000) return failed('This username or email is already used');
        throw err;
    }
    res.json({ success: true, msg: 'User registered' });
}));

router.post('/authenticate', handle(async (req, res) => {
    const username = text(req.body.username, 50).trim();
    const password = text(req.body.password, 1000);

    if (failedLogins.reached(username)) {
        return res.json({ success: false, msg: 'Too many attempts, try again in 15 minutes' });
    }
    const user = username ? await User.findOne({ username }) : null;
    const isMatch = await bcrypt.compare(password, user ? user.password : NO_USER_HASH);
    if (!user || !isMatch) {
        failedLogins.add(username);
        return res.json({ success: false, msg: 'Wrong username or password' });
    }
    failedLogins.clear(username);
    await User.updateOne({ _id: user._id }, { $set: { lastConnection: new Date() } });

    res.json({
        success: true,
        token: 'JWT ' + logIn(res, user),
        user: { id: user._id, name: user.name, username: user.username, email: user.email }
    });
}));

router.get('/users', requireLogin, handle(async (req, res) => {
    res.json({ users: await User.find().select(PUBLIC_FIELDS) });
}));

router.get('/profile', requireLogin, (req, res) => res.json({ user: req.user }));

router.get('/user/:id', requireLogin, handle(async (req, res) => {
    res.json(await User.findById(req.params.id).select(PUBLIC_FIELDS));
}));

router.get('/number', handle(async (req, res) => {
    res.json(await User.countDocuments());
}));

router.patch('/edit/addContentProfile/:id', requireSelf, handle(async (req, res) => {
    if (req.body.type === 'likedMovie') {
        const liked = likedMovies([...req.user.likedMovies, req.body]);
        await User.updateOne({ _id: req.user._id }, { $set: { likedMovies: liked } });
        return res.json({ success: true, msg: 'Liked movie added' });
    }
    if (req.body.type === 'ratedMovie') {
        await saveRatings(req.user, ratedMovies([...req.user.ratedMovies, req.body]));
        return res.json({ success: true, msg: 'Rated movie added' });
    }
    res.status(400).json({ success: false, msg: 'Invalid request' });
}));

router.patch('/edit/updateProfile/:id', requireSelf, handle(async (req, res) => {
    const changes = {
        name: text(req.body.name, 100).trim(),
        email: email(req.body.email),
        birthDate: text(req.body.birthDate, 40) || null,
        description: text(req.body.description, 5000)
    };
    if (!EMAIL.test(changes.email)) return res.json({ success: false, msg: 'Failed to update profile' });
    try {
        await User.updateOne({ _id: req.user._id }, { $set: changes });
    } catch (err) {
        if (err.code === 11000) return res.json({ success: false, msg: 'This email is already used' });
        throw err;
    }
    res.json({ success: true, msg: 'Profile updated' });
}));

router.patch('/edit/addPlace/:id', requireSelf, handle(async (req, res) => {
    const field = req.body.seen === false ? 'placesToSee' : 'placesSeen';
    const place = {
        timeStamp: typeof req.body.timeStamp === 'number' ? req.body.timeStamp : text(req.body.timeStamp, 40),
        longitude: Number(req.body.longitude),
        latitude: Number(req.body.latitude),
        title: text(req.body.title),
        address: text(req.body.address)
    };
    if (Number.isNaN(place.longitude) || Number.isNaN(place.latitude)) {
        return res.json({ success: false, msg: 'Failed to add place' });
    }
    await User.updateOne({ _id: req.user._id }, { $push: { [field]: { $each: [place], $slice: -1000 } } });
    res.json({ success: true, msg: 'Place added' });
}));

router.patch('/edit/deletePlace/:id', requireSelf, handle(async (req, res) => {
    const field = req.body.type === 'Seen' ? 'placesSeen' : 'placesToSee';
    const timeStamp = typeof req.body.timeStamp === 'number' ? req.body.timeStamp : text(req.body.timeStamp, 40);
    await User.updateOne({ _id: req.user._id }, { $pull: { [field]: { timeStamp } } });
    res.json({ success: true, msg: 'Place deleted' });
}));

// The website uses this for likes and ratings, and sends the whole profile.
// The other fields have their own addresses above.
router.put('/user/:id', requireSelf, handle(async (req, res) => {
    if (Array.isArray(req.body.likedMovies)) {
        await User.updateOne({ _id: req.user._id }, { $set: { likedMovies: likedMovies(req.body.likedMovies) } });
    }
    if (Array.isArray(req.body.ratedMovies)) {
        await saveRatings(req.user, ratedMovies(req.body.ratedMovies));
    }
    res.json({ success: true, msg: 'User updated' });
}));

module.exports = router;
