import { Request, Response } from 'express';
import * as attachmentService from '../services/attachment.service';

export const createUploadUrl = async (
  req: Request<
    { taskId: string },
    unknown,
    {
      fileName: string;
      mimeType: string;
      size: number;
    }
  >,
  res: Response,
) => {
  const result = await attachmentService.createUploadUrl(
    Number(req.params.taskId),
    req.body,
    req.user!,
  );

  res.status(200).json({
    success: true,
    message: 'Upload URL generated successfully',
    ...result,
  });
};

export const confirmUpload = async (
  req: Request<{ taskId: string }, unknown, { objectKey: string }>,
  res: Response,
) => {
  const attachment = await attachmentService.confirmUpload(
    Number(req.params.taskId),
    req.body.objectKey,
    req.user!,
  );

  res.status(201).json({
    success: true,
    message: 'Attachment uploaded successfully',
    attachment,
  });
};

export const getAttachments = async (
  req: Request<{ taskId: string }>,
  res: Response,
) => {
  const attachments = await attachmentService.getAttachments(
    Number(req.params.taskId),
    req.user!,
  );

  res.status(200).json({
    success: true,
    attachments,
  });
};

export const createDownloadUrl = async (
  req: Request<{
    taskId: string;
    attachmentId: string;
  }>,
  res: Response,
) => {
  const result = await attachmentService.createDownloadUrl(
    Number(req.params.taskId),
    Number(req.params.attachmentId),
    req.user!,
  );

  res.status(200).json({
    success: true,
    message: 'Download URL generated successfully',
    ...result,
  });
};

export const deleteAttachment = async (
  req: Request<{
    taskId: string;
    attachmentId: string;
  }>,
  res: Response,
) => {
  const result = await attachmentService.deleteAttachment(
    Number(req.params.taskId),
    Number(req.params.attachmentId),
    req.user!,
  );

  res.status(200).json({
    success: true,
    message: 'Attachment deleted successfully',
    attachment: result,
  });
};
