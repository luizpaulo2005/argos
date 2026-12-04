'use client'

import { Bell, History, Home, Monitor, Users } from 'lucide-react'

import { usePermissao } from '@/hooks/use-permissao'

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
} from '../ui/sidebar'
import { AppSidebarHeader } from './sidebar-header'
import { SidebarMenuItemSimple } from './sidebar-menu-item-simple'

const AppSidebar = () => {
  const { ehAdmin } = usePermissao()

  return (
    <Sidebar variant="sidebar" collapsible="icon">
      <AppSidebarHeader />
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Menu</SidebarGroupLabel>
          <SidebarMenu>
            <SidebarMenuItemSimple href="/" icon={Home} label="Início" />
            <SidebarMenuItemSimple
              href="/dispositivo"
              icon={Monitor}
              label="Dispositivos"
            />
            <SidebarMenuItemSimple href="/alerta" icon={Bell} label="Alertas" />
            <SidebarMenuItemSimple
              href="/evento"
              icon={History}
              label="Eventos"
            />
            {ehAdmin && (
              <SidebarMenuItemSimple
                href="/usuario"
                icon={Users}
                label="Usuários"
              />
            )}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  )
}

export { AppSidebar }
