'use client'

import {
  type ColumnDef,
  createPaginatedRowModel,
  createSortedRowModel,
  flexRender,
  type PaginationState,
  type RowData,
  rowPaginationFeature,
  rowSortingFeature,
  type SortingState,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import { Plus, Search } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import {
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

const dataTableFeatures = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
})

type DataTableFeatures = typeof dataTableFeatures

interface SharedDataTableProps<TData extends RowData, TValue> {
  columns: ColumnDef<DataTableFeatures, TData, TValue>[]
  data: TData[]
  searchPlaceholder?: string
  searchFields?: (keyof TData | string)[]
  createLabel?: string
  onCreateNew?: () => void
  children?: ReactNode
  paramPrefix?: string
  /** cursor pagination: busca o próximo bloco do servidor */
  onLoadMore?: () => void
  /** há mais registros no servidor além dos já carregados */
  hasMore?: boolean
  /** um bloco está sendo buscado agora */
  isFetchingMore?: boolean
  /** cursor pagination: informa o pageSize atual pra virar o `limit` da requisição */
  onPageSizeChange?: (pageSize: number) => void
  /** total real de registros no servidor (count da 1ª página) */
  totalCount?: number
  /** ordenação no servidor: com estas duas, a tabela não ordena localmente */
  sorting?: SortingState
  onSortingChange?: Dispatch<SetStateAction<SortingState>>
  /** busca no servidor: recebe o termo (com debounce) e pula o filtro local */
  onSearchChange?: (termo: string) => void
}

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100]

const DataTable = <TData extends RowData, TValue>({
  columns,
  data,
  searchPlaceholder = 'Buscar...',
  searchFields = [],
  createLabel,
  onCreateNew,
  children,
  paramPrefix = '',
  onLoadMore,
  hasMore = false,
  isFetchingMore = false,
  onPageSizeChange,
  totalCount,
  sorting: sortingServidor,
  onSortingChange,
  onSearchChange,
}: SharedDataTableProps<TData, TValue>) => {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const qKey = `${paramPrefix}q`
  const pageKey = `${paramPrefix}page`
  const pageSizeKey = `${paramPrefix}pageSize`

  const [sortingLocal, setSortingLocal] = useState<SortingState>([])
  const ordenacaoServidor = !!onSortingChange
  const buscaServidor = !!onSearchChange
  const sorting = sortingServidor ?? sortingLocal
  const [searchValue, setSearchValue] = useState(searchParams.get(qKey) ?? '')
  const [debouncedSearch, setDebouncedSearch] = useState(
    searchParams.get(qKey) ?? '',
  )
  const [pagination, setPagination] = useState<PaginationState>(() => {
    const page = Number(searchParams.get(pageKey))
    const pageSize = Number(searchParams.get(pageSizeKey))

    return {
      pageIndex: Number.isInteger(page) && page > 0 ? page - 1 : 0,
      pageSize: PAGE_SIZE_OPTIONS.includes(pageSize) ? pageSize : 10,
    }
  })

  // última querystring que este componente escreveu — evita reescrever igual e
  // serve de baseline pro sync.
  const lastWrittenQueryRef = useRef<string | null>(null)

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchValue), 300)
    return () => clearTimeout(t)
  }, [searchValue])

  // Sincroniza estado <- URL SÓ em navegação real do browser (back/forward).
  // `popstate` não dispara nos nossos `router.replace`, então paginar rápido
  // nunca é "puxado de volta" por uma leitura de URL defasada.
  useEffect(() => {
    const applyFromUrl = () => {
      const sp = new URLSearchParams(window.location.search)
      const queryParam = sp.get(qKey) ?? ''
      const pageParam = Number(sp.get(pageKey))
      const pageSizeParam = Number(sp.get(pageSizeKey))

      setSearchValue(queryParam)
      setDebouncedSearch(queryParam)
      setPagination((current) => ({
        pageIndex:
          Number.isInteger(pageParam) && pageParam > 0 ? pageParam - 1 : 0,
        pageSize: PAGE_SIZE_OPTIONS.includes(pageSizeParam)
          ? pageSizeParam
          : current.pageSize,
      }))
    }

    window.addEventListener('popstate', applyFromUrl)
    return () => window.removeEventListener('popstate', applyFromUrl)
  }, [qKey, pageKey, pageSizeKey])

  // busca no servidor: o termo sobe pro hook, que refaz a consulta
  useEffect(() => {
    onSearchChange?.(debouncedSearch.trim())
  }, [onSearchChange, debouncedSearch])

  const filteredData = useMemo(() => {
    if (buscaServidor || !debouncedSearch || !searchFields?.length) return data
    const q = debouncedSearch.toLowerCase()
    return data.filter((row) =>
      searchFields.some((field) => {
        const fieldStr = String(field)
        let v: unknown

        if (fieldStr.includes('.')) {
          const parts = fieldStr.split('.')
          v = parts.reduce<unknown>(
            (obj, key) => (obj as Record<string, unknown>)?.[key],
            row as Record<string, unknown>,
          )
        } else {
          v = (row as Record<string, unknown>)[fieldStr]
        }

        return (
          v !== undefined && v !== null && String(v).toLowerCase().includes(q)
        )
      }),
    )
  }, [buscaServidor, data, debouncedSearch, searchFields])

  const table = useTable({
    features: dataTableFeatures,
    data: filteredData,
    columns: columns as ColumnDef<DataTableFeatures, TData, unknown>[],
    // ordenação no servidor: as linhas já chegam na ordem; trocar a ordem
    // refaz a consulta, então volta pra 1ª página
    manualSorting: ordenacaoServidor,
    onSortingChange: (updater) => {
      if (onSortingChange) {
        setPagination((current) => ({ ...current, pageIndex: 0 }))
        onSortingChange(updater)
      } else {
        setSortingLocal(updater)
      }
    },
    onPaginationChange: setPagination,
    // cursor pagination: o `data` cresce a cada `fetchNextPage`; sem isto o
    // TanStack volta pra página 0 a cada bloco novo (paginar rápido "reseta").
    autoResetPageIndex: false,
    state: {
      sorting,
      pagination,
    },
  })

  // cursor pagination: o pageSize da tabela vira o `limit` da próxima
  // requisição (o hook usa num ref, sem refazer as páginas já buscadas).
  useEffect(() => {
    onPageSizeChange?.(pagination.pageSize)
  }, [onPageSizeChange, pagination.pageSize])

  // cursor pagination: quando a página atual alcança o fim do bloco já
  // carregado e há mais no servidor, prefetch do próximo bloco. Só anexa
  // linhas — nunca mexe em `pagination` — então a página atual não pula.
  useEffect(() => {
    if (!onLoadMore || !hasMore || isFetchingMore) return
    const loadedThrough = (pagination.pageIndex + 1) * pagination.pageSize
    if (loadedThrough >= data.length) onLoadMore()
  }, [
    onLoadMore,
    hasMore,
    isFetchingMore,
    pagination.pageIndex,
    pagination.pageSize,
    data.length,
  ])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const sanitizedSearch = debouncedSearch.trim()

    if (sanitizedSearch) {
      params.set(qKey, sanitizedSearch)
    } else {
      params.delete(qKey)
    }

    params.set(pageKey, String(pagination.pageIndex + 1))
    params.set(pageSizeKey, String(pagination.pageSize))

    const nextQuery = params.toString()
    const currentQuery = new URLSearchParams(window.location.search).toString()

    if (
      nextQuery === lastWrittenQueryRef.current ||
      nextQuery === currentQuery
    ) {
      return
    }

    // debounce: clicar "Próxima" várias vezes seguidas vira um replace só.
    // O sync estado<-URL só roda no popstate, então não há corrida com isto.
    const t = setTimeout(() => {
      lastWrittenQueryRef.current = nextQuery
      router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, {
        scroll: false,
      })
    }, 200)
    return () => clearTimeout(t)
  }, [
    debouncedSearch,
    pagination.pageIndex,
    pagination.pageSize,
    pathname,
    qKey,
    pageKey,
    pageSizeKey,
    router,
  ])

  // Com busca in-table ativa, `totalCount` (do servidor) não vale — cai no
  // que está carregado/filtrado. Com busca no servidor, o total já vem filtrado.
  const isSearching = !buscaServidor && debouncedSearch.trim().length > 0
  const useServerTotal = totalCount != null && !isSearching
  const displayTotal = useServerTotal ? totalCount : filteredData.length
  const pageCount = useServerTotal
    ? Math.max(1, Math.ceil(totalCount / pagination.pageSize))
    : table.getPageCount()
  const showApprox = !useServerTotal && hasMore

  return (
    <div className="space-y-3">
      <Card className="py-0">
        <CardContent className="flex flex-wrap items-center justify-between gap-4 px-3 py-2">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative max-w-sm flex-1">
              <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <Input
                placeholder={searchPlaceholder}
                value={searchValue}
                onChange={(e) => {
                  setSearchValue(e.target.value)
                  setPagination((currentPagination) => ({
                    ...currentPagination,
                    pageIndex: 0,
                  }))
                }}
                className="pl-9"
              />
            </div>
            {children}
          </div>
          {onCreateNew && (
            <Button onClick={onCreateNew}>
              <Plus className="size-4" />
              {createLabel ?? 'Novo'}
            </Button>
          )}
        </CardContent>
      </Card>

      <Card className="w-full overflow-hidden py-0">
        <CardContent className="px-3 py-2">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <TableHead key={header.id}>
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {table.getRowModel().rows?.length ? (
                  table.getRowModel().rows.map((row) => (
                    <TableRow key={row.id}>
                      {row.getAllCells().map((cell) => (
                        <TableCell key={cell.id}>
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext(),
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={columns.length}
                      className="h-24 text-center"
                    >
                      Nenhum resultado encontrado.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-sm">
            Registros por página
          </span>
          <Select
            value={String(pagination.pageSize)}
            onValueChange={(value) => {
              table.setPageSize(Number(value))
              table.setPageIndex(0)
            }}
          >
            <SelectTrigger className="h-8 w-22.5">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="10">10</SelectItem>
              <SelectItem value="25">25</SelectItem>
              <SelectItem value="50">50</SelectItem>
              <SelectItem value="100">100</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="text-muted-foreground text-sm">
          Mostrando {table.getRowModel().rows.length} de {displayTotal}
          {showApprox && '+'} registro(s) - Página{' '}
          {table.state.pagination.pageIndex + 1} de {pageCount}
          {showApprox && '+'}
          {isFetchingMore && ' · carregando…'}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            Anterior
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage() || isFetchingMore}
          >
            Próxima
          </Button>
        </div>
      </div>
    </div>
  )
}

export { DataTable, type DataTableFeatures }
