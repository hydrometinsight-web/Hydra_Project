/** The HydroCore app icon. The light theme shows its light version (hc-light.css). */
export default function Mark({ size, alt = '', className = '' }: { size: number; alt?: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/hydrocore/app/dark/icon-${size > 40 ? 192 : 96}.png`} alt={alt} width={size} height={size} data-hc-mark className={`shrink-0 object-contain ${className}`} />
}
