import bcrypt from 'bcrypt';
import prisma from '../config/database';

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

export default async function globalSetup() {
  // Clean leftover tasks before starting the test run.
  await prisma.task.deleteMany({
    where: {
      user: {
        email: {
          in: testUsers.map((user) => user.email),
        },
      },
    },
  });

  // Create or reset test users once.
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
  }

  // This function runs once after all test files finish.
  return async () => {
    try {
      await prisma.task.deleteMany({
        where: {
          user: {
            email: {
              in: testUsers.map((user) => user.email),
            },
          },
        },
      });

      await prisma.user.deleteMany({
        where: {
          email: {
            in: testUsers.map((user) => user.email),
          },
        },
      });
    } finally {
      await prisma.$disconnect();
    }
  };
}
