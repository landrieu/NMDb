const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
    name: String,
    email: { type: String, required: true, unique: true },
    username: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    registrationDate: Date,
    birthDate: Date,
    likedMovies: Array,
    ratedMovies: Array,
    placesSeen: Array,
    placesToSee: Array,
    description: String,
    lastConnection: Date
});

module.exports = mongoose.model('User', UserSchema);
