const router = require('express').Router();
const Movie = require('../models/movie');
const config = require('../config/database');
const handle = require('../lib/handle');
const fetchJson = require('../lib/fetchJson');
const { requireLogin, requireAdmin, isAdmin } = require('../lib/auth');
const { text, list } = require('../lib/clean');

const FIELDS = ['title', 'director', 'actors', 'location', 'releaseDate', 'budget', 'poster', 'plot', 'metascore', 'imdbId'];
const OMDB = 'https://www.omdbapi.com/';
const TMDB = 'https://api.themoviedb.org/3/';

const asText = (value) => text(typeof value === 'number' ? String(value) : value, 5000);

const movieFields = (body) => {
    const movie = {};
    FIELDS.forEach((field) => {
        if (body[field] !== undefined) movie[field] = asText(body[field]);
    });
    return movie;
};

const fromOMDb = (id) => fetchJson(OMDB, { i: id, apikey: config.OMDb_API_KEY, plot: 'full' });

// What people add to a movie page: they can add and remove their own entries only.
const mergeContent = (saved, sent, user) => [
    ...saved.filter((entry) => entry.idUser !== user.id),
    ...list(sent, 100)
        .filter((entry) => entry.idUser === user.id)
        .map((entry) => ({
            title: text(entry.title),
            content: text(entry.content, 10000),
            idUser: user.id,
            username: user.username,
            date: text(entry.date, 40)
        }))
];

// Ids go into the address of another site, so only letters and digits are allowed.
router.param('id', (req, res, next, id) => {
    if (/^[A-Za-z0-9]{1,30}$/.test(id)) return next();
    res.status(400).json({ success: false, msg: 'Invalid request' });
});

router.post('/postMovie', requireLogin, handle(async (req, res) => {
    const movie = { ...movieFields(req.body), rating: -1, nbVotes: 0 };
    if (!movie.title) return res.json({ success: false, msg: 'Failed to post the movie' });
    if (movie.director === '' && movie.imdbId) {
        const data = await fromOMDb(movie.imdbId);
        if (!data.error) {
            movie.director = data.Director;
            movie.actors = data.Actors;
            movie.poster = data.Poster;
            movie.location = data.Country;
            movie.metascore = data.Metascore;
        }
    }
    await Movie.create(movie);
    res.json({ success: true, msg: 'Movie posted' });
}));

// The website sends the whole movie, also after a vote. Votes are counted from
// the users' own ratings (lib/ratings.js), so the rating sent here is ignored.
router.put('/updateMovie/:id', requireLogin, handle(async (req, res) => {
    const movie = await Movie.findById(req.params.id);
    if (!movie) return res.json({ success: false });
    const changes = isAdmin(req.user) ? movieFields(req.body) : {};
    ['contentAddedInfo', 'contentAddedSection'].forEach((field) => {
        if (Array.isArray(req.body[field])) changes[field] = mergeContent(movie[field], req.body[field], req.user);
    });
    await Movie.updateOne({ _id: movie._id }, { $set: changes }, { runValidators: true });
    res.json({ success: true });
}));

router.delete('/deleteMovie/:id', requireAdmin, handle(async (req, res) => {
    await Movie.deleteOne({ _id: req.params.id });
    res.json({ success: true, msg: 'Movie has been removed' });
}));

router.get('/movie/:title', handle(async (req, res) => {
    const movie = await Movie.findOne({ title: req.params.title.replace('_', ' ') });
    res.json(movie ? { success: true, movie } : { success: false, msg: 'Movie not found' });
}));

router.get('/movies', handle(async (req, res) => {
    res.json({ success: true, movies: await Movie.find().sort({ title: 1 }) });
}));

router.get('/movieById/:id', handle(async (req, res) => {
    const movie = await Movie.findById(req.params.id);
    res.json(movie ? { success: true, movie } : { success: false, msg: 'Movie not found' });
}));

/****************** OMDb *******************/
router.get('/movieFromIMDb/:id', handle(async (req, res) => {
    res.json(await fromOMDb(req.params.id));
}));

router.get('/searchFromIMDb', requireLogin, handle(async (req, res) => {
    res.json(await fetchJson(OMDB, { s: text(req.query.search), apikey: config.OMDb_API_KEY }));
}));

/****************** TMDb *******************/
const tmdbType = (type) => (type === 'series' ? 'tv' : 'movie');

router.get('/movieFromTMDb/:id', handle(async (req, res) => {
    res.json(await fetchJson(TMDB + tmdbType(req.query.type) + '/' + req.params.id, { api_key: config.TMDb_API_KEY }));
}));

router.get('/searchFromTMDb', requireLogin, handle(async (req, res) => {
    res.json(await fetchJson(TMDB + 'search/' + tmdbType(req.query.type), {
        api_key: config.TMDb_API_KEY,
        query: text(req.query.query),
        year: /^\d{4}$/.test(req.query.year) ? req.query.year : undefined
    }));
}));

router.get('/videos/:id', handle(async (req, res) => {
    res.json(await fetchJson(TMDB + 'movie/' + req.params.id + '/videos', { api_key: config.TMDb_API_KEY }));
}));

/****************** Stats ******************/
const top = (field) => Movie.find().sort({ [field]: -1 }).limit(5);

router.get('/stats', handle(async (req, res) => {
    const [bestRatingMovies, mostRatedMovies, numberMovies] = await Promise.all([
        top('rating'), top('nbVotes'), Movie.countDocuments()
    ]);
    res.json({ bestRatingMovies, mostRatedMovies, numberMovies });
}));

module.exports = router;
