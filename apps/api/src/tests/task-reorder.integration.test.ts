import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import prisma from '../config/database';
import { reorderTasks } from '../services/task.service';

const testEmail = 'task-reorder-coverage@example.com';
const triggerName = 'task_reorder_coverage_failure';
const functionName = 'task_reorder_coverage_failure_fn';

describe('Task reorder database integration', () => {
  let userId: number;

  beforeEach(async () => {
    await prisma.user.deleteMany({ where: { email: testEmail } });
    const user = await prisma.user.create({
      data: {
        name: 'Task Reorder Coverage',
        email: testEmail,
        passwordHash: 'not-used-by-this-test',
        role: 'user',
      },
    });
    userId = user.id;
  });

  afterEach(async () => {
    await prisma.user.deleteMany({ where: { email: testEmail } });
  });

  it('persists the requested order and sequential sort positions', async () => {
    const first = await prisma.task.create({
      data: {
        title: 'First task',
        userId,
        sortOrder: 1,
      },
    });
    const second = await prisma.task.create({
      data: {
        title: 'Second task',
        userId,
        sortOrder: 3,
      },
    });
    const unselected = await prisma.task.create({
      data: {
        title: 'Unselected task',
        userId,
        sortOrder: 2,
      },
    });

    await reorderTasks(
      { taskIds: [second.id, first.id] },
      { id: userId, role: 'user' },
    );

    const persistedTasks = await prisma.task.findMany({
      where: { userId },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: { id: true, sortOrder: true },
    });

    expect(persistedTasks).toEqual([
      { id: second.id, sortOrder: 1 },
      { id: unselected.id, sortOrder: 2 },
      { id: first.id, sortOrder: 3 },
    ]);
  });

  it('rolls back earlier sort updates when a later update fails', async () => {
    const rollbackTarget = await prisma.task.create({
      data: {
        title: 'Rollback sentinel',
        userId,
        sortOrder: 1,
      },
    });
    const precedingTask = await prisma.task.create({
      data: {
        title: 'Preceding task',
        userId,
        sortOrder: 2,
      },
    });

    await prisma.$executeRawUnsafe(
      `DROP TRIGGER IF EXISTS ${triggerName} ON tasks`,
    );
    await prisma.$executeRawUnsafe(`DROP FUNCTION IF EXISTS ${functionName}()`);

    try {
      await prisma.$executeRawUnsafe(`
        CREATE FUNCTION ${functionName}() RETURNS trigger AS $$
        BEGIN
          IF NEW.title = 'Rollback sentinel' AND NEW.sort_order = 2 THEN
            RAISE EXCEPTION 'forced task reorder failure';
          END IF;
          RETURN NEW;
        END;
        $$ LANGUAGE plpgsql
      `);
      await prisma.$executeRawUnsafe(`
        CREATE TRIGGER ${triggerName}
        BEFORE UPDATE ON tasks
        FOR EACH ROW EXECUTE FUNCTION ${functionName}()
      `);

      await expect(
        reorderTasks(
          { taskIds: [precedingTask.id, rollbackTarget.id] },
          { id: userId, role: 'user' },
        ),
      ).rejects.toThrow();

      const persistedTasks = await prisma.task.findMany({
        where: { userId },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        select: { id: true, sortOrder: true },
      });

      expect(persistedTasks).toEqual([
        { id: rollbackTarget.id, sortOrder: 1 },
        { id: precedingTask.id, sortOrder: 2 },
      ]);
    } finally {
      await prisma.$executeRawUnsafe(
        `DROP TRIGGER IF EXISTS ${triggerName} ON tasks`,
      );
      await prisma.$executeRawUnsafe(
        `DROP FUNCTION IF EXISTS ${functionName}()`,
      );
    }
  });
});
