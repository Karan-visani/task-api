'use client';

import { useRef } from 'react';
import {
  Paperclip,
  Upload,
  Download,
  Trash2,
  FileText,
  Image as ImageIcon,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  useTaskAttachments,
  useUploadTaskAttachment,
  useDeleteTaskAttachment,
} from '@/hooks/use-task-attachments';
import { getAttachmentDownloadUrl } from '@/lib/attachment-api';

type TaskAttachmentsProps = {
  taskId: number;
};

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function TaskAttachments({ taskId }: TaskAttachmentsProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    data: attachments = [],
    isLoading,
    isError,
  } = useTaskAttachments(taskId);

  const uploadMutation = useUploadTaskAttachment(taskId);
  const deleteMutation = useDeleteTaskAttachment(taskId);

  async function handleFileSelection(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    try {
      await uploadMutation.mutateAsync(file);
      toast.success('File uploaded successfully!');
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'File upload failed.',
      );
    } finally {
      event.target.value = '';
    }
  }

  async function handleDownload(attachmentId: number) {
    try {
      const downloadUrl = await getAttachmentDownloadUrl(taskId, attachmentId);

      const link = document.createElement('a');
      link.href = downloadUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Unable to download attachment.',
      );
    }
  }

  async function handleDelete(attachmentId: number) {
    const confirmed = window.confirm(
      'Are you sure you want to delete this attachment?',
    );

    if (!confirmed) return;

    try {
      await deleteMutation.mutateAsync(attachmentId);
      toast.success('Attachment deleted successfully!');
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to delete attachment.',
      );
    }
  }

  return (
    <div className="mt-4 space-y-3 border-t pt-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Paperclip className="size-4" />
          Attachments ({attachments.length})
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploadMutation.isPending}
        >
          {uploadMutation.isPending ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Uploading...
            </>
          ) : (
            <>
              <Upload className="mr-2 size-4" />
              Attach file
            </>
          )}
        </Button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,.docx"
          className="hidden"
          onChange={handleFileSelection}
          disabled={uploadMutation.isPending}
        />
      </div>

      {isLoading && (
        <p className="text-sm text-muted-foreground">Loading attachments...</p>
      )}

      {isError && (
        <p className="text-sm text-destructive">
          Failed to load attachments. Please refresh the page.
        </p>
      )}

      {!isLoading && !isError && attachments.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No attachments yet. Upload your first file.
        </p>
      )}

      {attachments.map((attachment) => {
        const isImage = attachment.mimeType.startsWith('image/');

        return (
          <div
            key={attachment.id}
            className="flex items-center gap-3 rounded-md border p-3"
          >
            {isImage ? (
              <ImageIcon className="size-5 shrink-0 text-blue-500" />
            ) : (
              <FileText className="size-5 shrink-0 text-muted-foreground" />
            )}

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                {attachment.fileName}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatFileSize(attachment.size)}
              </p>
            </div>

            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={`Download ${attachment.fileName}`}
              onClick={() => void handleDownload(attachment.id)}
            >
              <Download className="size-4" />
            </Button>

            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={`Delete ${attachment.fileName}`}
              disabled={deleteMutation.isPending}
              onClick={() => void handleDelete(attachment.id)}
            >
              <Trash2 className="size-4 text-destructive" />
            </Button>
          </div>
        );
      })}

      <p className="text-xs text-muted-foreground">
        PDF, PNG, JPEG and DOCX. Maximum file size: 5 MB.
      </p>
    </div>
  );
}
