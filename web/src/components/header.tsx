'use client'

import type { auth } from '@/auth'

import { Profile } from './profile'
import { ToggleTheme } from './toggle-theme'
import { SidebarTrigger } from './ui/sidebar'

type HeaderProps = {
  user: typeof auth.$Infer.Session.user | null
}

const Header = ({ user }: HeaderProps) => {
  return (
    <div className="flex items-center justify-between gap-2 border-b p-2">
      <SidebarTrigger />
      <div className="flex items-center gap-2">
        <ToggleTheme />
        <Profile user={user} />
      </div>
    </div>
  )
}

export { Header }
