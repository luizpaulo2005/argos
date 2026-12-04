import { SidebarHeader } from '../ui/sidebar'

const AppSidebarHeader = () => {
  return (
    <SidebarHeader className="flex h-[52.57px] flex-row items-center gap-2 overflow-hidden border-b">
      {/* mesmo desenho do favicon (app/icon.svg), nas cores da sidebar */}
      <div className="bg-sidebar-primary text-sidebar-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-md">
        <svg
          viewBox="2 2 28 28"
          className="size-6"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3.5 16C7.5 9 24.5 9 28.5 16C24.5 23 7.5 23 3.5 16Z" />
          <path d="M9 16H12.5L14.5 12L17.5 20L19.5 16H23" />
        </svg>
      </div>
      <span className="truncate font-semibold group-data-[collapsible=icon]:hidden">
        Argos
      </span>
    </SidebarHeader>
  )
}

export { AppSidebarHeader }
