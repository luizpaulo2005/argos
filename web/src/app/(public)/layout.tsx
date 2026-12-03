const PublicLayout = ({
  children,
}: Readonly<{ children: React.ReactNode }>) => {
  return (
    <main className="flex min-h-[calc(100vh-1rem)] items-center justify-center">
      {children}
    </main>
  )
}

export default PublicLayout
