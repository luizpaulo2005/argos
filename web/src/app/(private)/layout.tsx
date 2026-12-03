import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

import { auth } from '@/auth'
import { Header } from '@/components/header'
import { AppSidebar } from '@/components/sidebar'
import { SidebarProvider } from '@/components/ui/sidebar'
import { QueryProvider } from '@/providers/query'

const PrivateLayout = async ({
  children,
}: Readonly<{ children: React.ReactNode }>) => {
  const session = await auth.api.getSession({ headers: await headers() })

  if (!session) redirect('/login')

  return (
    <main className="overflow-x-hidden">
      <QueryProvider>
        <SidebarProvider defaultOpen>
          <AppSidebar />
          <section className="flex min-w-0 flex-1 flex-col gap-2">
            <Header user={session.user} />
            <section className="px-2">{children}</section>
          </section>
        </SidebarProvider>
      </QueryProvider>
    </main>
  )
}

export default PrivateLayout
