import { browse, type BrowseProps } from '@/components/Browse'
export async function generateMetadata(props: BrowseProps) {
  return (await browse('search', props)).meta
}
export default async function Page(props: BrowseProps) {
  return (await browse('search', props)).content
}
