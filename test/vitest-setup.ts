import { existsSync } from 'node:fs';

const testEnvFile = '.env.test.local';
if (existsSync(testEnvFile)) {
  process.loadEnvFile(testEnvFile);
}

const mongoUrl = process.env.MONGODB_URI_TEST?.trim();
const sqlUrl = process.env.SQL_DATABASE_URL_TEST?.trim();
if (!mongoUrl || !/^mongodb(?:\+srv)?:\/\//.test(mongoUrl)) {
  throw new Error('MONGODB_URI_TEST must point to a dedicated MongoDB test database.');
}
if (!sqlUrl || !/^postgres(?:ql)?:\/\//.test(sqlUrl)) {
  throw new Error('SQL_DATABASE_URL_TEST must point to a dedicated PostgreSQL test database.');
}

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = mongoUrl;
process.env.SQL_DATABASE_URL = sqlUrl;
process.env.PUBLIC_PORT = '4001';
process.env.PUBLIC_CORS_ORIGIN = 'http://localhost:3000';
process.env.PUBLIC_JWT_EXPIRATION = '7d';
process.env.SKIP_DB_CONNECT = 'false';
