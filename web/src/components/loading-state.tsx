import { Loader2 } from 'lucide-react'

interface LoadingStateProps {
  message?: string
}

const LoadingState = ({ message = 'Carregando...' }: LoadingStateProps) => {
  return (
    <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
      <div className="flex flex-col items-center gap-2">
        <Loader2 className="size-8 animate-spin" />
        <p className="text-muted-foreground text-sm">{message}</p>
      </div>
    </div>
  )
}

export { LoadingState }
