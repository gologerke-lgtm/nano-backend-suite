const { createApp } = require('./index');

const port = Number(process.env.PORT || 3000);
const dbPath = process.env.DB_PATH || './app.sqlite';
const jwtSecret = process.env.JWT_SECRET || 'dev-secret-change-me';

const { server } = createApp({ dbPath, jwtSecret });
server.listen(port, () => {
  console.log(`[NanoSQLite-API] Listening on http://127.0.0.1:${port} (db=${dbPath})`);
});
