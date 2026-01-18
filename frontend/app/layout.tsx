import type { Metadata } from 'next'
import { Providers } from './providers'
import AppLayout from '@/components/AppLayout'
import './globals.css'

export const metadata: Metadata = {
  title: 'CartSage - Grocery Carbon Optimizer',
  description: 'Optimize your grocery shopping for lower carbon footprint. Track, analyze, and reduce your food-related CO₂ emissions.',
  keywords: ['carbon footprint', 'grocery', 'sustainability', 'CO2', 'food emissions', 'eco-friendly'],
  authors: [{ name: 'CartSage Team' }],
  openGraph: {
    title: 'CartSage - Grocery Carbon Optimizer',
    description: 'Optimize your grocery shopping for lower carbon footprint',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        {/* Razorpay Checkout */}
        <script src="https://checkout.razorpay.com/v1/checkout.js" async />
      </head>
      <body className="gradient-mesh">
        <Providers>
          <AppLayout>{children}</AppLayout>
        </Providers>
      </body>
    </html>
  )
}
