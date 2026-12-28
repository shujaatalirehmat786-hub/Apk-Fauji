import { Empty } from '@/components/Blocks'
export default function Missing() {
  return (
    <Empty
      title="Page unavailable"
      body="This page doesn’t exist or the release has been withdrawn."
      href="/"
      label="Back to home"
    />
  )
}
