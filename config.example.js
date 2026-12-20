// Copy to config/database.js (git ignores that folder) and fill in your own values.
module.exports = {
    database: 'mongodb://localhost:27017/nmdb',
    // Long and random: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
    secret: '',
    // Id of the admin account, the same one the website uses. See scripts/make-admin.js
    adminIds: ['59666aecea78102328f6aeb3'],
    OMDb_API_KEY: '',
    TMDb_API_KEY: ''
};
