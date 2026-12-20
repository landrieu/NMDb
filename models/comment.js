const mongoose = require('mongoose');

const CommentSchema = new mongoose.Schema({
    title: { type: String, required: true },
    text: { type: String, required: true },
    username: String,
    idUser: { type: String, required: true },
    idMovie: { type: String, required: true },
    titleMovie: String,
    date: Date
});

module.exports = mongoose.model('Comment', CommentSchema);
