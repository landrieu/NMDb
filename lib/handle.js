// Sends the errors of an async route to the error handler in app.js.
module.exports = (route) => (req, res, next) => Promise.resolve(route(req, res, next)).catch(next);
