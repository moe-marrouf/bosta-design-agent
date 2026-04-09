import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Bosta Design Agent',
  description: 'PRD → Figma design spec powered by Untitled UI Super Kit',
  icons: {
    icon: 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><rect width=%22100%22 height=%22100%22 rx=%2216%22 fill=%22%23C0050F%22/><text y=%22.9em%22 font-size=%2270%22 x=%2212%22 fill=%22white%22 font-weight=%22700%22>B</text></svg>',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  )
}
