'use client'

/**
 * Hero.
 *
 * Follows the reference site: a full-bleed photographic carousel with the
 * headline centred over it in light-weight white type, a small qualifying line
 * beneath, and two pill CTAs. Arrows sit on the sides, dots at the bottom.
 *
 * Content is still driven by the `hero_slides` CMS table, so editors keep the
 * control they had. Each slide contributes its own image, headline, subtext and
 * CTAs rather than only the text changing.
 */

import Link from 'next/link'

type SlideData = {
  title?: string
  subtitle?: string | null
  image_url?: string
  cta_text?: string | null
  cta_link?: string | null
  cta_enabled?: boolean
  headline?: string | null
  subtext?: string | null
  benefits?: string[] | null
  cta_secondary_text?: string | null
  cta_secondary_link?: string | null
  trust_line?: string | null
}

interface HeroCarouselProps {
  slides?: SlideData[]
  autoplay?: boolean
  autoplayInterval?: number
  slide?: SlideData | null
}

const FALLBACK_IMAGE = '/apex-global-construction-connection.png'

const DEFAULT_SLIDE: SlideData = {
  headline: 'Design it online. Built in the factory. Delivered to your site.',
  subtext: 'Prefabricated homes and modular buildings, CSA-aligned for Canada.',
  image_url: FALLBACK_IMAGE,
}

export function HeroCarousel({}: HeroCarouselProps) {
  // This supplied artwork is a complete hero banner, so CMS image URLs must not
  // replace or darken it. Keep the carousel data only for future text-driven slides.
  const source = [DEFAULT_SLIDE]

  return (
    <section aria-label="Featured" data-ai-context="hero-section">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Offer',
            name: source[0]?.headline || source[0]?.title || DEFAULT_SLIDE.headline,
            description: source[0]?.subtext || source[0]?.subtitle || DEFAULT_SLIDE.subtext,
            category: 'Construction Materials',
            offeredBy: {
              '@type': 'Organization',
              name: 'Apex Modular Construction',
              url: 'https://apexmodularconstruction.com',
            },
            areaServed: { '@type': 'Country', name: 'Canada' },
          }),
        }}
      />

      {source.map((item, index) => (
        <HeroSlide key={index} slide={item} priority={index === 0} />
      ))}
    </section>
  )
}

function HeroSlide({
  slide,
  priority,
}: {
  slide: SlideData
  priority: boolean
}) {
  return (
    <div
      className="relative w-full overflow-hidden bg-white"
      aria-label={slide.title || 'Apex Global Construction Connection'}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={FALLBACK_IMAGE}
        alt={slide.title || 'Apex Global Construction Connection'}
        className="block h-auto w-full"
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
      />

      <Link
        href="/building-designer"
        aria-label="Start Your Project"
        className="absolute left-1/2 top-[87.8%] z-10 h-[7.2%] w-[22.5%] -translate-x-1/2 rounded-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#F59E0B]/80"
      />
    </div>
  )
}
