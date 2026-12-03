// import { Box } from 'lucide-react'

// export default function Logo({ size = 'md' }) {
//   return (
//     <div className={`logo logo-${size}`}>
//       <Box size={size === 'lg' ? 64 : 26} strokeWidth={size === 'lg' ? 2.2 : 2} />
//       <span>Mothys</span>
//     </div>
//   )
// }





// export default function Logo({ size = 'md' }) {
//   const logoSize = size === 'lg' ? 64 : 34

//   return (
//     <div className={`logo logo-${size}`}>
//       <img
//         src="/icons/icon-192.png"
//         alt="Mothys"
//         style={{
//           width: logoSize,
//           height: logoSize,
//           objectFit: 'contain',
//           flexShrink: 0
//         }}
//       />
//       <span>Mothys Application</span>
//     </div>
//   )
// }


export default function Logo({ size = 'md' }) {
  const isLarge = size === 'lg'

  return (
    <div className={`logo logo-${size}`}>
      <img
        src="/icons/mothys-logo.png"
        alt="Mothys"
        style={{
          width: isLarge ? 64 : 34,
          height: isLarge ? 64 : 34,
          objectFit: 'contain',
          background: 'transparent',
          flexShrink: 0
        }}
      />

      <span>Mothys</span>
    </div>
  )
}