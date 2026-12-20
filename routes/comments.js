const router = require('express').Router();
const Comment = require('../models/comment');
const handle = require('../lib/handle');
const { requireLogin, isAdmin } = require('../lib/auth');
const { text } = require('../lib/clean');

router.post('/postComment', requireLogin, handle(async (req, res) => {
    const comment = {
        title: text(req.body.title).trim(),
        text: text(req.body.text, 5000).trim(),
        username: req.user.username,
        idUser: req.user.id,
        idMovie: text(req.body.idMovie),
        titleMovie: text(req.body.titleMovie),
        date: new Date()
    };
    if (!comment.title || !comment.text || !comment.idMovie) {
        return res.json({ success: false, msg: 'Fill the title and the text' });
    }
    await Comment.create(comment);
    res.json({ success: true, msg: 'Comment posted' });
}));

router.get('/comments', handle(async (req, res) => {
    res.json({ success: true, comments: await Comment.find() });
}));

router.get('/commentsUser/:userId', handle(async (req, res) => {
    res.json({ success: true, comments: await Comment.find({ idUser: req.params.userId }) });
}));

router.get('/commentsMovie/:idMovie', handle(async (req, res) => {
    res.json({ success: true, comments: await Comment.find({ idMovie: req.params.idMovie }) });
}));

router.delete('/comment/:id', requireLogin, handle(async (req, res) => {
    const comment = await Comment.findById(req.params.id);
    if (!comment) return res.json({ success: false, msg: 'Comment not found' });
    if (comment.idUser !== req.user.id && !isAdmin(req.user)) {
        return res.status(403).json({ success: false, msg: 'Not allowed' });
    }
    await comment.deleteOne();
    res.json({ success: true, msg: 'Comment deleted' });
}));

router.get('/stats', handle(async (req, res) => {
    res.json({ numberComments: await Comment.countDocuments() });
}));

module.exports = router;
