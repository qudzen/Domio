import { Compass } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-center justify-center gap-5 py-20 text-center">
      <span className="grid size-16 place-items-center rounded-2xl bg-accent text-accent-foreground">
        <Compass className="size-8" />
      </span>
      <div className="flex flex-col gap-1">
        <h1 className="text-4xl font-bold tracking-tight">404</h1>
        <p className="text-muted-foreground">
          Такой страницы нет — возможно, ссылка устарела.
        </p>
      </div>
      <Button asChild>
        <Link to="/">На главную</Link>
      </Button>
    </div>
  )
}
