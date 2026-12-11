import type { Metadata, Viewport } from 'next';
import { Caveat, Gaegu } from 'next/font/google';
import './globals.css';

const gaegu = Gaegu({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-crayon',
  display: 'swap',
});

const caveat = Caveat({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-script',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Night Post — Crayon Advent Letter Calendar',
  description:
    'A warm hand-drawn crayon Advent letter calendar for two IELTS penfriends with custom-shaped crayon stamps and a hand-summoned 3D crayon Christmas tree.',
  manifest: '/manifest.json',
  icons: {
    icon: '/icon.svg',
    apple: '/icon-192.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#3B5678',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${gaegu.variable} ${caveat.variable}`}>
      <body>
        {/* Global SVG wax-crayon roughness filter + speckled handmade paper grain */}
        <svg
          aria-hidden="true"
          style={{ position: 'fixed', width: 0, height: 0, pointerEvents: 'none' }}
        >
          <defs>
            <filter id="crayon-wobble" x="-5%" y="-5%" width="110%" height="110%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.045"
                numOctaves="3"
                result="noise"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="noise"
                scale="2.4"
                xChannelSelector="R"
                yChannelSelector="G"
              />
            </filter>
            <filter id="crayon-text-rough" x="-4%" y="-4%" width="108%" height="108%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.09"
                numOctaves="2"
                result="noise"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="noise"
                scale="1.2"
                xChannelSelector="R"
                yChannelSelector="G"
              />
            </filter>
          </defs>
        </svg>

        <svg className="paper-grain-overlay" aria-hidden="true" width="100%" height="100%">
          <filter id="night-post-paper-grain">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.82"
              numOctaves="3"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="100%" height="100%" filter="url(#night-post-paper-grain)" />
        </svg>

        {children}
      </body>
    </html>
  );
}
