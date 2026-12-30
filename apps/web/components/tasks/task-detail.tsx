import type { Task } from '@task-api/shared';

type TaskDetailProps = {
  task: Task;
};

export function TaskDetail({ task }: TaskDetailProps) {
  const formattedDueDate = task.dueDate
    ? new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(task.dueDate))
    : null;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold">{task.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">Task #{task.id}</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-lg border p-3">
          <p className="text-sm text-muted-foreground">Status</p>
          <p className="mt-1 font-medium">
            {task.completed ? 'Completed' : 'Pending'}
          </p>
        </div>

        <div className="rounded-lg border p-3">
          <p className="text-sm text-muted-foreground">Priority</p>
          <p className="mt-1 font-medium capitalize">{task.priority}</p>
        </div>
      </div>

      <div>
        <p className="text-sm text-muted-foreground">Due date</p>
        <p className="mt-1 font-medium">
          {formattedDueDate ?? 'No deadline set'}
        </p>
      </div>
    </div>
  );
}
