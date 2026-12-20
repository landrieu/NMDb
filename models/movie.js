const mongoose = require('mongoose');

const MovieSchema = new mongoose.Schema({
    title: { type: String, required: true },
    director: String,
    actors: String,
    location: String,
    releaseDate: String,
    budget: String,
    poster: String,
    plot: String,
    metascore: String,
    imdbId: String,
    rating: Number,
    nbVotes: Number,
    contentAddedInfo: Array,
    contentAddedSection: Array
});

module.exports = mongoose.model('Movie', MovieSchema);
