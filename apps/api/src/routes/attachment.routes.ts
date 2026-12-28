import express from 'express';
import {
  createUploadUrl,
  confirmUpload,
  getAttachments,
  createDownloadUrl,
  deleteAttachment,
} from '../controller/attachment.controller';
import { validateBody } from '../middleware/validateBody';
import {
  CreateUploadUrlInputSchema,
  ConfirmUploadInputSchema,
} from '@task-api/shared';

export const attachmentRouter = express.Router();

attachmentRouter.post(
  '/:taskId/attachments/upload-url',
  validateBody(CreateUploadUrlInputSchema),
  createUploadUrl,
);

attachmentRouter.post(
  '/:taskId/attachments/confirm',
  validateBody(ConfirmUploadInputSchema),
  confirmUpload,
);

attachmentRouter.get('/:taskId/attachments', getAttachments);

attachmentRouter.get(
  '/:taskId/attachments/:attachmentId/download',
  createDownloadUrl,
);

attachmentRouter.delete('/:taskId/attachments/:attachmentId', deleteAttachment);
