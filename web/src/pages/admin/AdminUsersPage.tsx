import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  banUser,
  getAdminUsers,
  setUserRoles,
  unbanUser,
} from '../../api/admin'
import { getApiErrorMessage } from '../../api/errors'
import type { Role, User } from '../../api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/field'
import { Modal } from '@/components/app-modal'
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

const ALL_ROLES: Role[] = ['USER', 'HOST', 'ADMIN']

export function AdminUsersPage() {
  const queryClient = useQueryClient()
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [selectedRoles, setSelectedRoles] = useState<Role[]>([])

  const usersQuery = useQuery({
    queryKey: ['admin-users', search, page],
    queryFn: () => getAdminUsers(search, page),
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-users'] })
  }

  const banMutation = useMutation({
    mutationFn: banUser,
    onSuccess: () => {
      toast.success('Пользователь забанен')
      invalidate()
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось забанить'))
    },
  })

  const unbanMutation = useMutation({
    mutationFn: unbanUser,
    onSuccess: () => {
      toast.success('Пользователь разбанен')
      invalidate()
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось разбанить'))
    },
  })

  const rolesMutation = useMutation({
    mutationFn: () => setUserRoles(editingUser?.id as number, selectedRoles),
    onSuccess: () => {
      toast.success('Роли обновлены')
      setEditingUser(null)
      invalidate()
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось обновить роли'))
    },
  })

  const data = usersQuery.data
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">Пользователи</h1>

      <Card className="flex flex-wrap items-end gap-2">
        <Input
          label="Поиск по email или имени"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
        />
        <Button
          onClick={() => {
            setSearch(searchInput.trim())
            setPage(1)
          }}
        >
          Найти
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setSearchInput('')
            setSearch('')
            setPage(1)
          }}
        >
          Сбросить
        </Button>
      </Card>

      {usersQuery.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Card className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Имя</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Роли</TableHead>
                <TableHead>Статус</TableHead>
                <TableHead>Действия</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(data?.items ?? []).map((user) => (
                <TableRow key={user.id}>
                  <TableCell>{user.name}</TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {user.roles.map((role) => (
                        <Badge key={role} variant="info">
                          {role}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={user.status === 'ACTIVE' ? 'success' : 'destructive'}
                    >
                      {user.status === 'ACTIVE' ? 'Активен' : 'Забанен'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {user.status === 'ACTIVE' ? (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => banMutation.mutate(user.id)}
                          disabled={banMutation.isPending}
                        >
                          Бан
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => unbanMutation.mutate(user.id)}
                          disabled={unbanMutation.isPending}
                        >
                          Разбан
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditingUser(user)
                          setSelectedRoles(user.roles)
                        }}
                      >
                        Роли
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <Pagination page={page} totalPages={totalPages} onChange={setPage} />

      <Modal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title="Роли пользователя"
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">{editingUser?.email}</p>
          <div className="flex flex-col gap-2">
            {ALL_ROLES.map((role) => (
              <label key={role} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border"
                  checked={selectedRoles.includes(role)}
                  onChange={() =>
                    setSelectedRoles((current) =>
                      current.includes(role)
                        ? current.filter((item) => item !== role)
                        : [...current, role],
                    )
                  }
                />
                {role}
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditingUser(null)}>
              Отмена
            </Button>
            <Button
              onClick={() => rolesMutation.mutate()}
              disabled={rolesMutation.isPending}
            >
              Сохранить
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
