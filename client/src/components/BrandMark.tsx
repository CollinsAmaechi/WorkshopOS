type BrandMarkProps = { compact?: boolean; className?: string }

export default function BrandMark({ compact = false, className = '' }: BrandMarkProps) {
  return (
    <span className={`brand-mark brand-mark--custom ${compact ? 'brand-mark--compact' : ''} ${className}`.trim()} aria-label="WorkshopOS">
      <svg viewBox="0 0 40 40" role="img" aria-hidden="true" focusable="false">
        <path d="M7 29V11l7.2 11.1L21.4 11v18" />
        <path d="M25 11h8v5h-8v7h8v6h-8" />
        <path d="M5 34h30" />
      </svg>
    </span>
  )
}
