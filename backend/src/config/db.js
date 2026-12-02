import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDatabase() {
  mongoose.set('strictQuery', true);

  const options = {
    serverSelectionTimeoutMS: 10000,
    family: 4,
  };

  try {
    await mongoose.connect(env.mongodbUri, options);
  } catch (err) {
    const isSrvDnsError =
      env.mongodbUri.startsWith('mongodb+srv://') &&
      (err?.syscall === 'querySrv' || err?.code === 'ECONNREFUSED' || err?.code === 'ETIMEOUT');

    if (!isSrvDnsError) {
      throw err;
    }

    console.warn('[DB] SRV DNS lookup failed with system DNS; retrying via 8.8.8.8 / 1.1.1.1...');
    dns.setServers(['8.8.8.8', '1.1.1.1']);
    await mongoose.connect(env.mongodbUri, options);
  }

  console.log(`[DB] Connected to MongoDB: ${mongoose.connection.name}`);
}

