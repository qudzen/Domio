import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { getApiErrorMessage } from '../api/errors'
import { useAuth } from '../auth/useAuth'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/field'

const schema = z
  .object({
    name: z.string().min(1, 'Укажите имя').max(100, 'Слишком длинное имя'),
    email: z.string().email('Некорректный email'),
    password: z
      .string()
      .min(8, 'Пароль должен содержать минимум 8 символов')
      .max(128),
    confirmPassword: z.string().min(1, 'Повторите пароль'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Пароли не совпадают',
  })

type FormValues = z.infer<typeof schema>

export function RegisterPage() {
  const { register: registerUser } = useAuth()
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const onSubmit = async (values: FormValues) => {
    setServerError(null)
    try {
      await registerUser(values.name, values.email, values.password)
      toast.success('Аккаунт создан')
      navigate('/profile', { replace: true })
    } catch (error) {
      const message = getApiErrorMessage(error, 'Не удалось зарегистрироваться')
      setServerError(message)
      toast.error(message)
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <Card className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Регистрация</h1>
          <p className="text-sm text-muted-foreground">
            Создайте аккаунт гостя. Хозяином можно стать позже в профиле.
          </p>
        </div>

        <form
          className="flex flex-col gap-3"
          onSubmit={handleSubmit(onSubmit)}
          noValidate
        >
          <Input
            label="Имя"
            autoComplete="name"
            error={errors.name?.message}
            {...register('name')}
          />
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
            autoComplete="new-password"
            error={errors.password?.message}
            {...register('password')}
          />
          <Input
            label="Повторите пароль"
            type="password"
            autoComplete="new-password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />

          {serverError ? (
            <p className="text-sm text-destructive">{serverError}</p>
          ) : null}

          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Регистрация...' : 'Зарегистрироваться'}
          </Button>
        </form>

        <p className="text-sm text-muted-foreground">
          Уже есть аккаунт?{' '}
          <Link to="/login" className="font-medium text-primary">
            Войти
          </Link>
        </p>
      </Card>
    </div>
  )
}
