import { TriangleAlert } from 'lucide-react'
import { Link, useRouteError } from 'react-router-dom'
import { Button } from '@/components/ui/button'

export function ErrorPage() {
  const error = useRouteError()
  const message =
    error instanceof Error ? error.message : 'Неизвестная ошибка'

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-background px-4 text-center text-foreground">
      <span className="grid size-16 place-items-center rounded-2xl bg-destructive/10 text-destructive">
        <TriangleAlert className="size-8" />
      </span>
      <div className="flex max-w-md flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight tracking-tight">
          Что-то пошло не так
        </h1>
        <p className="text-sm text-muted-foreground">
          Не удалось показать страницу. Попробуйте обновить или вернуться на
          главную.
        </p>
        <p className="mt-2 break-words text-xs text-muted-foreground/70">
          {message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button onClick={() => window.location.reload()} variant="outline">
          Обновить
        </Button>
        <Button asChild>
          <Link to="/">На главную</Link>
        </Button>
      </div>
    </div>
  )
}
