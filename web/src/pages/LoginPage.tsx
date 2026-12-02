import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { getApiErrorMessage } from '../api/errors'
import { useAuth } from '../auth/useAuth'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/field'

const schema = z.object({
  email: z.string().email('Некорректный email'),
  password: z.string().min(1, 'Укажите пароль'),
})

type FormValues = z.infer<typeof schema>

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const from =
    (location.state as { from?: string } | null)?.from ?? '/profile'

  const onSubmit = async (values: FormValues) => {
    setServerError(null)
    try {
      await login(values.email, values.password)
      toast.success('Вы вошли в аккаунт')
      navigate(from, { replace: true })
    } catch (error) {
      const message = getApiErrorMessage(error, 'Не удалось войти')
      setServerError(message)
      toast.error(message)
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <Card className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Вход</h1>
          <p className="text-sm text-muted-foreground">
            Войдите, чтобы бронировать и управлять объектами.
          </p>
        </div>

        <form
          className="flex flex-col gap-3"
          onSubmit={handleSubmit(onSubmit)}
          noValidate
        >
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            {...register('email')}
          />
          <Input
            label="Пароль"
            type="password"
            autoComplete="current-password"
            error={errors.password?.message}
            {...register('password')}
          />

          {serverError ? (
            <p className="text-sm text-destructive">{serverError}</p>
          ) : null}

          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Вход...' : 'Войти'}
          </Button>
        </form>

        <p className="text-sm text-muted-foreground">
          Нет аккаунта?{' '}
          <Link to="/register" className="font-medium text-primary">
            Зарегистрироваться
          </Link>
        </p>
      </Card>
    </div>
  )
}
