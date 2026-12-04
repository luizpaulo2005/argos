import './globals.css'

import type { Metadata } from 'next'
import { Inter, JetBrains_Mono as JetBrainsMono } from 'next/font/google'
import { headers } from 'next/headers'

import { Toaster } from '@/components/ui/sonner'
import { ProgressProvider } from '@/providers/progress'
import { ThemeProvider } from '@/providers/theme'

export const metadata: Metadata = {
  title: 'Argos - Monitoramento',
}

const fontSans = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
})

const fontMono = JetBrainsMono({
  subsets: ['latin'],
  variable: '--font-mono',
})

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // gerado no proxy.ts; o script de tema do next-themes precisa dele no CSP
  const nonce = (await headers()).get('x-nonce') ?? undefined

  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body
        className={`${fontSans.variable} ${fontMono.variable} bg-muted overflow-x-hidden antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          nonce={nonce}
        >
          <ProgressProvider>
            <Toaster richColors />
            {children}
          </ProgressProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
