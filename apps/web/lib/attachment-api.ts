const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const;

export type Attachment = {
  id: number;
  fileName: string;
  mimeType: string;
  size: number;
  taskId: number;
  createdAt: string;
};

type ApiResponse<T> = {
  success: boolean;
  message?: string;
} & T;

type UploadUrlResponse = ApiResponse<{
  uploadUrl: string;
  objectKey: string;
  expiresIn: number;
}>;

type ConfirmResponse = ApiResponse<{
  attachment: Attachment;
}>;

type DownloadResponse = ApiResponse<{
  downloadUrl: string;
  expiresIn: number;
}>;

async function attachmentApiFetch<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${window.location.origin}${endpoint}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Something went wrong. Please try again.');
  }

  return data as T;
}

export async function getTaskAttachments(
  taskId: number,
): Promise<Attachment[]> {
  const response = await attachmentApiFetch<
    ApiResponse<{ attachments: Attachment[] }>
  >(`/api/v1/tasks/${taskId}/attachments`);

  return response.attachments;
}

export async function uploadTaskAttachment(
  taskId: number,
  file: File,
): Promise<Attachment> {
  if (!ALLOWED_TYPES.includes(file.type as (typeof ALLOWED_TYPES)[number])) {
    throw new Error('Only PDF, PNG, JPEG and DOCX files are allowed.');
  }

  if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
    throw new Error('File size must be between 1 byte and 5 MB.');
  }

  // Step 1: Request a presigned upload URL.
  const uploadData = await attachmentApiFetch<UploadUrlResponse>(
    `/api/v1/tasks/${taskId}/attachments/upload-url`,
    {
      method: 'POST',
      body: JSON.stringify({
        fileName: file.name,
        mimeType: file.type,
        size: file.size,
      }),
    },
  );

  // Step 2: Upload the actual file directly to MinIO.
  const uploadResponse = await fetch(uploadData.uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': file.type,
    },
    body: file,
  });

  if (!uploadResponse.ok) {
    throw new Error('File upload to storage failed.');
  }

  // Step 3: Confirm the upload with our API.
  const confirmData = await attachmentApiFetch<ConfirmResponse>(
    `/api/v1/tasks/${taskId}/attachments/confirm`,
    {
      method: 'POST',
      body: JSON.stringify({
        objectKey: uploadData.objectKey,
      }),
    },
  );

  return confirmData.attachment;
}

export async function getAttachmentDownloadUrl(
  taskId: number,
  attachmentId: number,
): Promise<string> {
  const response = await attachmentApiFetch<DownloadResponse>(
    `/api/v1/tasks/${taskId}/attachments/${attachmentId}/download`,
  );

  return response.downloadUrl;
}

export async function deleteTaskAttachment(
  taskId: number,
  attachmentId: number,
): Promise<void> {
  await attachmentApiFetch(
    `/api/v1/tasks/${taskId}/attachments/${attachmentId}`,
    {
      method: 'DELETE',
    },
  );
}
