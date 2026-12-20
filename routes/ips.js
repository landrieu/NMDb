const router = require('express').Router();

// The website still calls this at start. Visitors' addresses are no longer stored.
router.post('/postIP', (req, res) => res.json({ success: false, msg: 'Not stored' }));

module.exports = router;
