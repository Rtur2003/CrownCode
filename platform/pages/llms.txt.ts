/** /llms.txt, generated like the sitemap so it can't drift from the catalog. */

import type { GetServerSideProps } from 'next'
import { DEFAULT_LOCALE } from '@/config/site'
import { buildLlmsTxt } from '@/config/llms'

export const getServerSideProps: GetServerSideProps = async ({ res, locale }) => {
  if (locale && locale !== DEFAULT_LOCALE) {
    return { notFound: true }
  }
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400')
  res.write(buildLlmsTxt())
  res.end()
  return { props: {} }
}

export default function Llms() {
  return null
}
