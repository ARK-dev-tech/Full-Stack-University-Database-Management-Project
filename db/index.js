//This is for connecting Neon database

const { Pool } = require('pg');

const pool = new Pool({
    connectionString: 'postgresql://projectdb_owner:npg_sTMzPGkFo5x7@ep-rough-band-a1osqtep-pooler.ap-southeast-1.aws.neon.tech/projectdb?sslmode=require',
    ssl: {
        rejectUnauthorized: false
    }
});

module.exports = pool;