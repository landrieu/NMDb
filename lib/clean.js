// Keeps only text, cut to a maximum length. Anything else becomes an empty text.
const text = (value, max = 200) => (typeof value === 'string' ? value.slice(0, max) : '');
const list = (value, max = 1000) => (Array.isArray(value) ? value.slice(0, max) : [])
    .filter((item) => item && typeof item === 'object');

const isId = (value) => typeof value === 'string' && /^[a-f0-9]{24}$/.test(value);
const uniqueById = (items) => [...new Map(items.map((item) => [item.id, item])).values()];

const likedMovies = (value) => uniqueById(list(value)
    .filter((movie) => isId(movie.id))
    .map((movie) => ({ id: movie.id, title: text(movie.title) })));

const ratedMovies = (value) => uniqueById(list(value)
    .filter((movie) => isId(movie.id) && typeof movie.rate === 'number' && movie.rate >= 0 && movie.rate <= 5)
    .map((movie) => ({ id: movie.id, title: text(movie.title), rate: movie.rate })));

module.exports = { text, list, isId, likedMovies, ratedMovies };
