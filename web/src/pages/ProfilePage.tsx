import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import {
  becomeHostRequest,
  changePasswordRequest,
  updateProfileRequest,
} from '../api/auth'
import { getApiErrorMessage } from '../api/errors'
import type { User } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/field'

const profileSchema = z.object({
  name: z.string().min(1, 'Укажите имя').max(100, 'Слишком длинное имя'),
  phone: z.string().max(30, 'Слишком длинный телефон'),
})

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Укажите текущий пароль'),
    newPassword: z
      .string()
      .min(8, 'Пароль должен содержать минимум 8 символов')
      .max(128),
    confirmNewPassword: z.string().min(1, 'Повторите новый пароль'),
  })
  .refine((values) => values.newPassword === values.confirmNewPassword, {
    path: ['confirmNewPassword'],
    message: 'Пароли не совпадают',
  })

type ProfileValues = z.infer<typeof profileSchema>
type PasswordValues = z.infer<typeof passwordSchema>

export function ProfilePage() {
  const { user } = useAuth()
  if (!user) {
    return null
  }
  return <ProfileContent user={user} />
}

function ProfileContent({ user }: { user: User }) {
  const { setUser, logout, logoutAll } = useAuth()
  const navigate = useNavigate()

  const profileForm = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user.name, phone: user.phone ?? '' },
  })

  const passwordForm = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmNewPassword: '',
    },
  })

  const profileMutation = useMutation({
    mutationFn: updateProfileRequest,
    onSuccess: (updated) => {
      setUser(updated)
      toast.success('Профиль обновлён')
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось сохранить профиль'))
    },
  })

  const passwordMutation = useMutation({
    mutationFn: changePasswordRequest,
    onSuccess: () => {
      toast.success('Пароль изменён. Другие сессии завершены.')
      passwordForm.reset()
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось изменить пароль'))
    },
  })

  const hostMutation = useMutation({
    mutationFn: becomeHostRequest,
    onSuccess: (updated) => {
      setUser(updated)
      toast.success('Теперь вы хозяин')
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось стать хозяином'))
    },
  })

  const isHost =
    user.roles.includes('HOST') || user.roles.includes('ADMIN')

  const handleLogout = async () => {
    await logout()
    toast.success('Вы вышли из аккаунта')
    navigate('/')
  }

  const handleLogoutAll = async () => {
    try {
      await logoutAll()
      toast.success('Вы вышли со всех устройств')
      navigate('/login', { replace: true })
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Не удалось выйти со всех устройств'))
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">Профиль</h1>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground">{user.email}</span>
          <Badge variant={user.status === 'ACTIVE' ? 'success' : 'destructive'}>
            {user.status === 'ACTIVE' ? 'Активен' : 'Заблокирован'}
          </Badge>
          {user.roles.map((role) => (
            <Badge key={role} variant="info">
              {role}
            </Badge>
          ))}
        </div>
      </div>

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-foreground">Личные данные</h2>
        <form
          className="flex flex-col gap-3"
          onSubmit={profileForm.handleSubmit((values) =>
            profileMutation.mutate(values),
          )}
          noValidate
        >
          <Input
            label="Имя"
            error={profileForm.formState.errors.name?.message}
            {...profileForm.register('name')}
          />
          <Input
            label="Телефон"
            error={profileForm.formState.errors.phone?.message}
            {...profileForm.register('phone')}
          />
          <Button type="submit" disabled={profileMutation.isPending}>
            {profileMutation.isPending ? 'Сохранение...' : 'Сохранить'}
          </Button>
        </form>
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-foreground">Смена пароля</h2>
        <form
          className="flex flex-col gap-3"
          onSubmit={passwordForm.handleSubmit((values) =>
            passwordMutation.mutate(values),
          )}
          noValidate
        >
          <Input
            label="Текущий пароль"
            type="password"
            autoComplete="current-password"
            error={passwordForm.formState.errors.currentPassword?.message}
            {...passwordForm.register('currentPassword')}
          />
          <Input
            label="Новый пароль"
            type="password"
            autoComplete="new-password"
            error={passwordForm.formState.errors.newPassword?.message}
            {...passwordForm.register('newPassword')}
          />
          <Input
            label="Повторите новый пароль"
            type="password"
            autoComplete="new-password"
            error={passwordForm.formState.errors.confirmNewPassword?.message}
            {...passwordForm.register('confirmNewPassword')}
          />
          <Button type="submit" disabled={passwordMutation.isPending}>
            {passwordMutation.isPending ? 'Сохранение...' : 'Сменить пароль'}
          </Button>
        </form>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">Хозяин</h2>
        {isHost ? (
          <p className="text-sm text-muted-foreground">
            У вас есть роль хозяина — можно создавать объекты.
          </p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              Станьте хозяином, чтобы публиковать объекты.
            </p>
            <Button
              onClick={() => hostMutation.mutate()}
              disabled={hostMutation.isPending}
            >
              {hostMutation.isPending ? 'Оформление...' : 'Стать хозяином'}
            </Button>
          </>
        )}
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">Сессии</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={handleLogout}>
            Выйти
          </Button>
          <Button variant="destructive" onClick={handleLogoutAll}>
            Выйти со всех устройств
          </Button>
        </div>
      </Card>
    </div>
  )
}
