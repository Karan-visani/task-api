import { S3Client } from '@aws-sdk/client-s3';

const region = process.env.S3_REGION || 'us-east-1';

const credentials = {
  accessKeyId: process.env.S3_ACCESS_KEY!,
  secretAccessKey: process.env.S3_SECRET_KEY!,
};

// Used for API-side communication inside Docker.
export const s3Client = new S3Client({
  region,
  endpoint: process.env.S3_ENDPOINT || 'http://localhost:9000',
  credentials,
  forcePathStyle: true,
});

// Used only to generate URLs accessible by the browser.
export const s3PresignClient = new S3Client({
  region,
  endpoint: process.env.S3_PUBLIC_ENDPOINT || 'http://localhost:9000',
  credentials,
  forcePathStyle: true,
});

export const S3_BUCKET = process.env.S3_BUCKET || 'task-attachments';
