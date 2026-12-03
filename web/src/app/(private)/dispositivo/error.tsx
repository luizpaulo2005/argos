'use client'

import { AlertCircle } from 'lucide-react'
import { useEffect } from 'react'

import { Button } from '@/components/ui/button'

const Error = ({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) => {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
      <div className="text-center">
        <AlertCircle className="mx-auto size-12 text-red-500" />
        <h2 className="mt-4 text-2xl font-bold">Algo deu errado!</h2>
        <p className="text-muted-foreground mt-2">
          {error.message || 'Ocorreu um erro ao carregar os dispositivos'}
        </p>
        <Button onClick={reset} className="mt-4">
          Tentar novamente
        </Button>
      </div>
    </div>
  )
}

export default Error
