import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
export function storage() {
  return new S3Client({
    region: process.env.S3_REGION,
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: !!process.env.S3_ENDPOINT,
  })
}
export const bucket = () => process.env.S3_BUCKET!
export async function signed(key: string) {
  return getSignedUrl(
    storage(),
    new GetObjectCommand({ Bucket: bucket(), Key: key, ResponseContentDisposition: 'attachment' }),
    { expiresIn: 60 },
  )
}
