import 'dotenv/config';
import bcrypt from 'bcrypt';
import prisma from '../src/config/database';

async function main() {
  const databaseName = new URL(process.env.DATABASE_URL!).pathname.slice(1);

  if (databaseName !== 'task_api_test_db') {
    throw new Error(
      `Unsafe database: ${databaseName}. Expected task_api_test_db.`,
    );
  }

  const testUsers = [
    {
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'admin12345',
      role: 'admin' as const,
    },
    {
      name: 'New User',
      email: 'newuser@example.com',
      password: 'password123',
      role: 'user' as const,
    },
  ];

  for (const user of testUsers) {
    const passwordHash = await bcrypt.hash(user.password, 10);

    await prisma.user.upsert({
      where: { email: user.email },
      update: {
        name: user.name,
        passwordHash,
        role: user.role,
      },
      create: {
        name: user.name,
        email: user.email,
        passwordHash,
        role: user.role,
      },
    });

    console.log(`Seeded: ${user.email}`);
  }
}

main()
  .catch((error) => {
    console.error('E2E seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
