import { Badge } from '@/components/ui/badge'

const DispositivoStatusBadge = ({ online }: { online: boolean }) => {
  return online ? (
    <Badge className="bg-emerald-600 text-white">Online</Badge>
  ) : (
    <Badge variant="destructive">Offline</Badge>
  )
}

const DispositivoPessoalBadge = () => {
  return <Badge variant="outline">Pessoal</Badge>
}

export { DispositivoPessoalBadge, DispositivoStatusBadge }
