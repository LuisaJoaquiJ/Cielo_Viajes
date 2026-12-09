import Image from 'next/image'
import { BRAND_NAME } from '@/lib/brand'

type BrandLogoProps = {
  className?: string
  priority?: boolean
}

export function BrandLogo({ className = 'h-10 w-auto', priority = false }: BrandLogoProps) {
  return (
    <Image
      src="/logo-blues-travels.png"
      alt={BRAND_NAME}
      width={1400}
      height={595}
      priority={priority}
      className={className}
    />
  )
}
