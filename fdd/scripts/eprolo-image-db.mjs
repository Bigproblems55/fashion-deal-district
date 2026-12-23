import 'dotenv/config';
import pg from 'pg';

export async function connectCatalog() {
  const url = new URL(process.env.DIRECT_URL || process.env.DATABASE_URL);
  url.searchParams.delete('sslmode');
  const client = new pg.Client({ connectionString: url.href, ssl: { servername: url.hostname } });
  await client.connect();
  return client;
}
