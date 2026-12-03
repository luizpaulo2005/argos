'use client'

import { LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar'

interface SidebarMenuItemSimpleProps {
  href: string
  icon: LucideIcon
  label: string
}

const SidebarMenuItemSimple = ({
  href,
  icon: Icon,
  label,
}: SidebarMenuItemSimpleProps) => {
  const pathname = usePathname()
  // /dispositivo também fica ativo no detalhe (/dispositivo/[id])
  const isActive = href === '/' ? pathname === '/' : pathname.startsWith(href)

  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={isActive}>
        <Link href={href} prefetch={false}>
          <Icon />
          <span>{label}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

export { SidebarMenuItemSimple }
