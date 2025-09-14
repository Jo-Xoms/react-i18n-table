import * as React from "react"
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { ArrowUpDown } from "lucide-react"

export function DataTableDemo() {
  const [data, setData] = React.useState([])
  const [keys, setKeys] = React.useState([])
  const [langs, setLangs] = React.useState([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [isSaving, setIsSaving] = React.useState(false)

  const [sorting, setSorting] = React.useState([])
  const [columnFilters, setColumnFilters] = React.useState([])
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: 10,
  })

  const [showIncompleteOnly, setShowIncompleteOnly] = React.useState(false)

  // обновляем данные в state
  const updateData = (rowIndex, columnId, value) => {
    setData((old) =>
      old.map((row, index) =>
        index === rowIndex ? { ...row, [columnId]: value } : row
      )
    )
  }

  // проценты заполненности по языкам
  const completionPercentages = React.useMemo(() => {
    if (!data.length) return {}
    const totals = {}
    for (const lang of langs) {
      const filled = data.filter((row) => row[lang] && row[lang].trim() !== "")
        .length
      totals[lang] = Math.round((filled / data.length) * 100)
    }
    return totals
  }, [data, langs])

  // грузим данные
  React.useEffect(() => {
    fetch("/api/translations")
      .then((res) => {
        if (!res.ok) throw new Error("Ошибка при загрузке API")
        return res.json()
      })
      .then((json) => {
        setData(json)

        const allKeys = Object.keys(json[0] || {})
        setKeys(allKeys)

        // определяем языковые ключи (можно менять по своему правилу)
        const languageKeys = allKeys.filter(
          (k) => k !== "id" && /^[a-z]{2,3}$/i.test(k)
        )
        setLangs(languageKeys)

        setIsLoading(false)
      })
      .catch((err) => {
        console.error("Ошибка загрузки данных:", err)
        setIsLoading(false)
      })
  }, [])

  // сохраняем данные
  const saveAll = async () => {
    setIsSaving(true)
    try {
      for (const row of data) {
        if (!row.id) continue
        const response = await fetch("/api/translations", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(row),
        })
        if (!response.ok) throw new Error(await response.text())
      }
      alert("Все данные успешно сохранены!")
    } catch (err) {
      console.error("Ошибка сохранения:", err)
    } finally {
      setIsSaving(false)
    }
  }

  // генерируем колонки динамически
  const columns = React.useMemo(() => {
    if (!keys.length) return []

    return keys.map((key) => {
      if (key === "id") {
        return {
          accessorKey: "id",
          header: "Key",
          cell: ({ row }) => <b>{row.getValue("id")}</b>,
        }
      }

      const isLang = langs.includes(key)

      return {
        accessorKey: key,
        header: ({ column }) =>
          isLang ? (
            <Button
              variant="ghost"
              onClick={() =>
                column.toggleSorting(column.getIsSorted() === "asc")
              }
            >
              {key.toUpperCase()} ({completionPercentages[key] ?? 0}%)
              <ArrowUpDown className="ml-2 h-4 w-4" />
            </Button>
          ) : (
            key
          ),
        cell: ({ row, column, getValue, table }) => {
          const initialValue = getValue()
          const [value, setValue] = React.useState(initialValue)

          React.useEffect(() => {
            setValue(initialValue)
          }, [initialValue])

          const onBlur = () => {
            table.options.meta?.updateData(row.index, column.id, value)
          }

          return (
            <Input
              id={`${row.id}-${column.id}`}
              name={`${row.id}-${column.id}`}
              value={value ?? ""}
              onChange={(e) => setValue(e.target.value)}
              onBlur={onBlur}
              className="w-full"
            />
          )
        },
      }
    })
  }, [keys, langs, completionPercentages])

  const filteredData = React.useMemo(() => {
    if (!showIncompleteOnly) return data
    return data.filter((row) =>
      langs.some((lang) => !row[lang] || row[lang].trim() === "")
    )
  }, [data, langs, showIncompleteOnly])

  const table = useReactTable({
    data: filteredData,
    columns,
    state: { sorting, columnFilters, pagination },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    meta: { updateData },
  })

  if (isLoading) return <div className="p-4">Загрузка переводов...</div>

  return (
    <div className="w-full">
      <div className="flex items-center py-4 space-x-2">
        <Input
          placeholder="Фильтр по ключу..."
          value={table.getColumn("id")?.getFilterValue() ?? ""}
          onChange={(e) => table.getColumn("id")?.setFilterValue(e.target.value)}
          className="max-w-sm"
        />
        <Button onClick={saveAll} variant="outline" disabled={isSaving}>
          {isSaving ? "Сохраняю..." : "Сохранить"}
        </Button>
        <Button
          onClick={() => setShowIncompleteOnly((prev) => !prev)}
          variant={showIncompleteOnly ? "default" : "outline"}
        >
          {showIncompleteOnly ? "Показать все" : "Только неполные"}
        </Button>
      </div>

      <div className="rounded-md border overflow-x-auto">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>
                {hg.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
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
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center">
                  Нет данных
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
