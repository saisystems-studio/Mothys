/**
 * Mothys brand mark.
 *
 * Uses the tightly cropped logo (public/icons/mothys-logo-wide.png).
 * The old square file had a lot of transparent padding, which made the
 * logo look tiny and off-centre when forced into a small square box.
 * The image now keeps its natural wide shape and is sized by height.
 *
 * size: 'sm' (mobile bar), 'md' (sidebar, default), 'lg' (auth screens)
 */
export default function Logo({ size = 'md', className = '' }) {
  return (
    <div className={`logo logo-${size} ${className}`}>
      <img
        src="/icons/mothys-logo-wide.png"
        alt="Mothys"
        className="logo-img"
        draggable="false"
      />
    </div>
  )
}
