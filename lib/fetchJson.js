const https = require('https');

// Gets JSON from a movie API. Gives { error: true } when that fails.
module.exports = (address, params) => new Promise((resolve) => {
    const url = new URL(address);
    Object.keys(params).forEach((name) => {
        if (params[name] !== undefined) url.searchParams.set(name, params[name]);
    });
    const failed = () => resolve({ success: false, error: true, msg: 'Movie service not available' });
    const request = https.get(url, { timeout: 10000 }, (response) => {
        let body = '';
        response.setEncoding('utf8');
        response.on('data', (chunk) => { body += chunk; });
        response.on('error', failed);
        response.on('end', () => {
            try {
                resolve(JSON.parse(body));
            } catch (err) {
                failed();
            }
        });
    });
    request.on('timeout', () => request.destroy(new Error('timeout')));
    request.on('error', failed);
});
