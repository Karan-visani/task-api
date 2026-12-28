import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  getTaskAttachments,
  uploadTaskAttachment,
  deleteTaskAttachment,
} from '@/lib/attachment-api';

export function useTaskAttachments(taskId: number) {
  return useQuery({
    queryKey: ['attachments', taskId],
    queryFn: () => getTaskAttachments(taskId),
    staleTime: 30_000,
    retry: false,
  });
}

export function useUploadTaskAttachment(taskId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (file: File) => uploadTaskAttachment(taskId, file),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['attachments', taskId],
      });
    },
  });
}

export function useDeleteTaskAttachment(taskId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (attachmentId: number) =>
      deleteTaskAttachment(taskId, attachmentId),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['attachments', taskId],
      });
    },
  });
}
