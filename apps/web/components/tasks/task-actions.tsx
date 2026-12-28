'use client';

import { useState } from 'react';
import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import { deleteTaskAction } from '@/actions/deleteTaskAction';

import { EditTaskDialog } from './edit-task-dialog';
import { initialDeleteTaskState } from '@/actions/deleteTaskTypes';

type TaskActionsProps = {
  taskId: number;
  title: string;
  completed: boolean;
  priority: 'low' | 'medium' | 'high';
  dueDate: string | null;
};

export function TaskActions({
  taskId,
  title,
  completed,
  priority,
  dueDate,
}: TaskActionsProps) {
  const [editOpen, setEditOpen] = useState(false);

  const queryClient = useQueryClient();

  const deleteTaskMutation = useMutation({
    mutationFn: async (id: number) => {
      const formData = new FormData();
      formData.append('id', String(id));

      return deleteTaskAction(initialDeleteTaskState, formData);
    },

    onSuccess: async (result) => {
      if (!result.success) {
        toast.error(result.message);
        return;
      }

      await queryClient.invalidateQueries({
        queryKey: ['tasks'],
      });

      toast.success('Task deleted successfully!');
    },

    onError: () => {
      toast.error('Something went wrong while deleting the task.');
    },
  });

  function handleDelete() {
    deleteTaskMutation.mutate(taskId);
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon" aria-label="Task actions" />
          }
        >
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setEditOpen(true)}>
            <Pencil className="size-4" />
            Edit
          </DropdownMenuItem>

          <DropdownMenuItem
            onClick={handleDelete}
            disabled={deleteTaskMutation.isPending}
            className="text-destructive"
          >
            <Trash2 className="size-4" />
            {deleteTaskMutation.isPending ? 'Deleting...' : 'Delete'}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <EditTaskDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        taskId={taskId}
        initialTitle={title}
        initialCompleted={completed}
        initialPriority={priority}
        initialDueDate={dueDate}
      />
    </>
  );
}
