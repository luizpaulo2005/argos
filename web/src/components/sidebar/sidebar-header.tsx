import { Eye } from 'lucide-react'

import { SidebarHeader } from '../ui/sidebar'

const AppSidebarHeader = () => {
  return (
    <SidebarHeader className="flex h-[52.57px] flex-row items-center gap-2 overflow-hidden border-b">
      <Eye className="size-8 shrink-0" />
      <span className="truncate font-semibold group-data-[collapsible=icon]:hidden">
        Argos
      </span>
    </SidebarHeader>
  )
}

export { AppSidebarHeader }
