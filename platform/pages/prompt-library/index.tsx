// Prompt Library: the prompt set for Claude coding agents and how to start with it.

import React from 'react'
import type { NextPage } from 'next'
import { MainLayout } from '@/components/Layout/MainLayout'
import { WorldPage } from '@/components/UI/WorldPage'
import { PRODUCT_CATALOG, resolveProduct } from '@/config/product-catalog'
import { worldName } from '@/config/showroom-worlds'
import { useLanguage } from '@/context/LanguageContext'
import world from '@/styles/components/world-page.module.css'

const ENTRY = PRODUCT_CATALOG.find(entry => entry.id === 'prompt-library')
const REPOSITORY = 'https://github.com/Rtur2003/Claude-Code-Promts-Skills'

const PromptLibraryPage: NextPage = () => {
  const { t } = useLanguage()
  if (!ENTRY) {return null}
  const item = resolveProduct(ENTRY, t)
  const copy = t.promptLibraryPage
  const heading = (t.products?.items?.['promptLibrary']?.heading as string | undefined) ?? item.title

  return (
    <MainLayout title={item.title} description={item.description}>
      <WorldPage world="prompt-library" title={worldName(ENTRY, item.title)} lead={item.showroomDescription}>
        <section className={world.section} aria-labelledby="prompt-library-start">
          <div className={world.sectionHead}>
            <h2 id="prompt-library-start">{heading}</h2>
          </div>
          <div className={world.sectionBody}>
            <ol className={world.interpretation}>
              {copy.steps.map(step => <li key={step}>{step}</li>)}
            </ol>
          </div>
        </section>
        <section className={world.section} aria-labelledby="prompt-library-inside">
          <div className={world.sectionHead}>
            <h2 id="prompt-library-inside">{copy.insideHeading}</h2>
          </div>
          <div className={world.sectionBody}>
            <ul className={world.interpretation}>
              {copy.inside.map(line => <li key={line}>{line}</li>)}
            </ul>
            <a className={world.link} href={REPOSITORY} target="_blank" rel="noopener noreferrer">{copy.repoLink}</a>
          </div>
        </section>
      </WorldPage>
    </MainLayout>
  )
}

export default PromptLibraryPage
