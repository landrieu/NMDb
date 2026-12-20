const Movie = require('../models/movie');

// Updates the average of one movie when a user adds, changes or removes a rating.
const applyVote = async (id, before, after) => {
    const movie = await Movie.findById(id);
    if (!movie) return;
    const votes = movie.nbVotes || 0;
    const total = votes > 0 ? movie.rating * votes : 0;
    const newVotes = Math.max(0, votes + (after === undefined ? 0 : 1) - (before === undefined ? 0 : 1));
    const newTotal = total + (after || 0) - (before || 0);
    await Movie.updateOne({ _id: id }, {
        $set: { nbVotes: newVotes, rating: newVotes > 0 ? Math.min(5, Math.max(0, newTotal / newVotes)) : -1 }
    });
};

// Compares a user's old and new lists of ratings.
module.exports = async (oldList, newList) => {
    const before = new Map(oldList.map((movie) => [movie.id, movie.rate]));
    const after = new Map(newList.map((movie) => [movie.id, movie.rate]));
    for (const id of new Set([...before.keys(), ...after.keys()])) {
        if (before.get(id) !== after.get(id)) await applyVote(id, before.get(id), after.get(id));
    }
};
