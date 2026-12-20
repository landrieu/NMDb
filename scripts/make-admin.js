// Gives a registered account the admin rights: node scripts/make-admin.js <username>
// The website knows the admin by a fixed id, so the account is saved again under that id.
const mongoose = require('mongoose');
const config = require('../config/database');
const User = require('../models/user');

const run = async () => {
    const adminId = config.adminIds[0];
    await mongoose.connect(config.database);
    const user = await User.findOne({ username: process.argv[2] || '' }).lean();
    if (!user) throw new Error('No account with this username');
    if (String(user._id) === adminId) return 'This account is already the admin';
    if (await User.exists({ _id: adminId })) throw new Error('Another account is already the admin');
    await User.deleteOne({ _id: user._id });
    try {
        await User.create({ ...user, _id: adminId });
    } catch (err) {
        await User.create(user);
        throw err;
    }
    return 'Done. Log in again on the website.';
};

run().then(console.log, (err) => {
    console.log(err.message);
    process.exitCode = 1;
}).then(() => mongoose.disconnect());
