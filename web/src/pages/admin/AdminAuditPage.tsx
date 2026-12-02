import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { getAuditLogs } from '../../api/admin'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/field'
import { Pagination } from '@/components/app-pagination'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

export function AdminAuditPage() {
  const [entityInput, setEntityInput] = useState('')
  const [entity, setEntity] = useState('')
  const [page, setPage] = useState(1)

  const logsQuery = useQuery({
    queryKey: ['admin-audit', entity, page],
    queryFn: () => getAuditLogs({ entity: entity || undefined, page }),
  })

  const data = logsQuery.data
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">Audit log</h1>

      <Card className="flex flex-wrap items-end gap-2">
        <Input
          label="Фильтр по entity"
          placeholder="listing, user, booking…"
          value={entityInput}
          onChange={(event) => setEntityInput(event.target.value)}
        />
        <Button
          onClick={() => {
            setEntity(entityInput.trim())
            setPage(1)
          }}
        >
          Применить
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setEntityInput('')
            setEntity('')
            setPage(1)
          }}
        >
          Сбросить
        </Button>
      </Card>

      {logsQuery.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Card className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Дата</TableHead>
                <TableHead>Актор</TableHead>
                <TableHead>Действие</TableHead>
                <TableHead>Сущность</TableHead>
                <TableHead>ID</TableHead>
                <TableHead>IP</TableHead>
                <TableHead>Meta</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(data?.items ?? []).map((log) => (
                <TableRow key={log.id}>
                  <TableCell>{new Date(log.createdAt).toLocaleString('ru-RU')}</TableCell>
                  <TableCell>{log.actorId ?? '—'}</TableCell>
                  <TableCell>{log.action}</TableCell>
                  <TableCell>{log.entity}</TableCell>
                  <TableCell>{log.entityId}</TableCell>
                  <TableCell>{log.ip ?? '—'}</TableCell>
                  <TableCell>
                    <span className="block max-w-48 truncate text-xs text-muted-foreground">
                      {log.meta ? JSON.stringify(log.meta) : '—'}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <Pagination page={page} totalPages={totalPages} onChange={setPage} />
    </div>
  )
}
