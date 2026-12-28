import {
  PutObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';
import path from 'node:path';

import prisma from '../config/database';
import { s3Client, s3PresignClient, S3_BUCKET } from '../config/s3';
import { BadRequestError, NotFoundError } from '../errors/appError';
import redis from '../config/redis';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const UPLOAD_TTL = 600;

const ALLOWED_TYPES: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    '.docx',
};

type User = {
  id: number;
  role: 'user' | 'admin';
};

type PendingUpload = {
  taskId: number;
  fileName: string;
  mimeType: string;
  size: number;
  objectKey: string;
};

export async function createUploadUrl(
  taskId: number,
  file: {
    fileName: string;
    mimeType: string;
    size: number;
  },
  user: User,
) {
  if (
    !Number.isInteger(file.size) ||
    file.size <= 0 ||
    file.size > MAX_FILE_SIZE
  ) {
    throw new BadRequestError('File size must be between 1 byte and 5 MB');
  }

  const extension = ALLOWED_TYPES[file.mimeType];

  if (!extension) {
    throw new BadRequestError('File type is not allowed');
  }

  const task = await prisma.task.findFirst({
    where:
      user.role === 'admin' ? { id: taskId } : { id: taskId, userId: user.id },
    select: { id: true },
  });

  if (!task) {
    throw new NotFoundError('Task not found');
  }

  const safeBaseName = path
    .basename(file.fileName)
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 150);

  const objectKey = `tasks/${task.id}/${randomUUID()}-${safeBaseName}`;

  const command = new PutObjectCommand({
    Bucket: S3_BUCKET,
    Key: objectKey,
    ContentType: file.mimeType,
  });

  const uploadUrl = await getSignedUrl(s3PresignClient, command, {
    expiresIn: 300,
    signableHeaders: new Set(['content-type']),
  });

  const pendingUpload: PendingUpload = {
    taskId: task.id,
    fileName: safeBaseName,
    mimeType: file.mimeType,
    size: file.size,
    objectKey,
  };

  await redis.set(
    `pending-upload:${objectKey}`,
    JSON.stringify(pendingUpload),
    { EX: UPLOAD_TTL },
  );

  return {
    uploadUrl,
    objectKey,
    expiresIn: 300,
  };
}

export async function confirmUpload(
  taskId: number,
  objectKey: string,
  user: User,
) {
  const task = await prisma.task.findFirst({
    where:
      user.role === 'admin' ? { id: taskId } : { id: taskId, userId: user.id },
    select: { id: true },
  });

  if (!task) {
    throw new NotFoundError('Task not found');
  }

  const pendingData = await redis.get(`pending-upload:${objectKey}`);

  if (!pendingData) {
    throw new BadRequestError('Upload request expired or is invalid');
  }

  const pendingUpload = JSON.parse(pendingData) as PendingUpload;

  if (
    pendingUpload.taskId !== task.id ||
    pendingUpload.objectKey !== objectKey
  ) {
    throw new BadRequestError('Invalid upload confirmation');
  }

  const object = await s3Client.send(
    new HeadObjectCommand({
      Bucket: S3_BUCKET,
      Key: objectKey,
    }),
  );

  if (object.ContentLength !== pendingUpload.size) {
    throw new BadRequestError('Uploaded file size does not match');
  }

  if (object.ContentType !== pendingUpload.mimeType) {
    throw new BadRequestError('Uploaded file type does not match');
  }

  const attachment = await prisma.attachment.create({
    data: {
      fileName: pendingUpload.fileName,
      objectKey,
      mimeType: pendingUpload.mimeType,
      size: pendingUpload.size,
      taskId: task.id,
    },
  });

  await redis.del(`pending-upload:${objectKey}`);

  return attachment;
}

export async function getAttachments(taskId: number, user: User) {
  // Verify that the task exists and the user has permission to access it.
  const task = await prisma.task.findFirst({
    where: {
      id: taskId,
      ...(user.role === 'admin' ? {} : { userId: user.id }),
    },
  });

  if (!task) {
    throw new NotFoundError('Task not found');
  }

  // Retrieve all attachments belonging to this task.
  const attachments = await prisma.attachment.findMany({
    where: {
      taskId: task.id,
    },
    orderBy: {
      createdAt: 'desc',
    },
    select: {
      id: true,
      fileName: true,
      mimeType: true,
      size: true,
      taskId: true,
      createdAt: true,
    },
  });

  return attachments;
}

export async function createDownloadUrl(
  taskId: number,
  attachmentId: number,
  user: User,
) {
  // Verify task ownership.
  const task = await prisma.task.findFirst({
    where: {
      id: taskId,
      ...(user.role === 'admin' ? {} : { userId: user.id }),
    },
  });

  if (!task) {
    throw new NotFoundError('Task not found');
  }

  // Find the attachment and ensure it belongs to this task.
  const attachment = await prisma.attachment.findFirst({
    where: {
      id: attachmentId,
      taskId: task.id,
    },
  });

  if (!attachment) {
    throw new NotFoundError('Attachment not found');
  }

  // Generate a temporary download URL.
  const command = new GetObjectCommand({
    Bucket: S3_BUCKET,
    Key: attachment.objectKey,
    ResponseContentType: attachment.mimeType,
    ResponseContentDisposition: `attachment; filename="${attachment.fileName.replace(/["\\]/g, '_')}"`,
  });

  const downloadUrl = await getSignedUrl(s3PresignClient, command, {
    expiresIn: 300,
  });

  return {
    downloadUrl,
    expiresIn: 300,
  };
}

export async function deleteAttachment(
  taskId: number,
  attachmentId: number,
  user: User,
) {
  // Verify task ownership.
  const task = await prisma.task.findFirst({
    where: {
      id: taskId,
      ...(user.role === 'admin' ? {} : { userId: user.id }),
    },
  });

  if (!task) {
    throw new NotFoundError('Task not found');
  }

  // Verify that the attachment belongs to this task.
  const attachment = await prisma.attachment.findFirst({
    where: {
      id: attachmentId,
      taskId: task.id,
    },
  });

  if (!attachment) {
    throw new NotFoundError('Attachment not found');
  }

  // Delete the actual file from MinIO.
  await s3Client.send(
    new DeleteObjectCommand({
      Bucket: S3_BUCKET,
      Key: attachment.objectKey,
    }),
  );

  // Delete the metadata from PostgreSQL.
  await prisma.attachment.delete({
    where: {
      id: attachment.id,
    },
  });

  return {
    id: attachment.id,
    fileName: attachment.fileName,
  };
}
