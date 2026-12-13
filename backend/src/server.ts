import 'dotenv/config';
import path from 'node:path';
import { createApp } from './app';
import { createDatabase, seedDatabase } from './db/database';

const PORT = Number(process.env.PORT) || 4000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'events.sqlite');

const db = createDatabase(DB_PATH);
seedDatabase(db);

const app = createApp(db);

app.listen(PORT, () => {
  console.log(`Event Ticket Booking API listening on http://localhost:${PORT}`);
});
