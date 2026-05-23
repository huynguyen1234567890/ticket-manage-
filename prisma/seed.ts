import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { Role } from '../src/generated/prisma/enums';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not set');
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('--- Bat dau seed du lieu ---');

  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {
      email: 'admin@concert.com',
      phone: '0123456789',
      role: Role.ADMIN,
    },
    create: {
      username: 'admin',
      password: 'admin123',
      email: 'admin@concert.com',
      phone: '0123456789',
      role: Role.ADMIN,
    },
  });

  console.log(`--- Seed thanh cong. Tai khoan admin: ${admin.username} ---`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
