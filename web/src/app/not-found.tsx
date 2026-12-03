import Link from 'next/link'

const Page = () => {
  return (
    <div className="flex min-h-screen min-w-screen flex-col items-center justify-center gap-2">
      <p className="text-2xl font-semibold">Página não encontrada</p>
      <Link href="/" className="text-primary hover:underline">
        Voltar para a página inicial
      </Link>
    </div>
  )
}

export default Page
