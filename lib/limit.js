// Counts attempts in memory. nginx doesn't pass the visitor's address, so the
// limits are per username or for the whole site.
module.exports = (max, minutes) => {
    const attempts = new Map();
    const recent = (key) => (attempts.get(key) || []).filter((time) => time > Date.now() - minutes * 60000);
    return {
        reached: (key) => recent(key).length >= max,
        add: (key) => {
            if (attempts.size > 5000) attempts.clear();
            attempts.set(key, [...recent(key), Date.now()]);
        },
        clear: (key) => attempts.delete(key)
    };
};
