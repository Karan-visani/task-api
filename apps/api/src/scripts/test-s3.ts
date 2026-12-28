import { HeadBucketCommand } from '@aws-sdk/client-s3';
import { S3_BUCKET, s3Client } from '../config/s3';

async function testS3() {
  try {
    await s3Client.send(
      new HeadBucketCommand({
        Bucket: S3_BUCKET,
      }),
    );

    console.log(`S3 connection successful!`);
    console.log(`Bucket "${S3_BUCKET}" is accessible.`);
  } catch (error) {
    console.error('S3 connection failed:', error);
    process.exitCode = 1;
  } finally {
    s3Client.destroy();
  }
}

testS3();
