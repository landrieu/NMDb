const express = require('express');
const mongoose = require('mongoose');
const compression = require('compression');
const config = require('./config/database');

mongoose.set('strictQuery', true);
mongoose.connection.on('connected', () => console.log('connected to DB'));
mongoose.connection.on('error', (err) => console.log('Error ' + err.message));
mongoose.connect(config.database).catch((err) => {
    console.log('Could not connect to the DB: ' + err.message);
    process.exit(1); // PM2 starts the app again
});

const app = express();
const router = express.Router();
const port = process.env.PORT || 8085;

app.disable('x-powered-by');
router.use(compression());
router.use(express.json({ limit: '200kb' }));

// The answers depend on who is logged in, so nothing may keep a copy.
router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
});

router.use('/users', require('./routes/users'));
router.use('/movies', require('./routes/movies'));
router.use('/comments', require('./routes/comments'));
router.use('/ips', require('./routes/ips'));

router.get('/', (req, res) => res.send('Invalid Endpoint'));

app.use('/nmdb/api/', router);

// Errors end here, so a bad request can't stop the server.
app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.name === 'CastError' || err.name === 'ValidationError') {
        return res.status(400).json({ success: false, msg: 'Invalid request' });
    }
    if (err.status && err.status < 500) {
        return res.status(err.status).json({ success: false, msg: 'Invalid request' });
    }
    console.log(err);
    res.status(500).json({ success: false, msg: 'Server error' });
});

app.listen(port, () => console.log('Server started on port ' + port));
