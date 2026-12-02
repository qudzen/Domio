import { Home } from 'lucide-react'
import { Link } from 'react-router-dom'

export function Footer() {
  return (
    <footer className="border-t border-border/60 bg-muted/30">
      <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-10 sm:grid-cols-3 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground">
              <Home className="size-4" />
            </span>
            <span className="font-semibold tracking-tight">Domio</span>
          </div>
          <p className="text-sm text-muted-foreground">
            Посуточная аренда квартир и домов для ваших поездок.
          </p>
        </div>
        <div className="flex flex-col gap-2 text-sm">
          <span className="font-medium text-foreground">Гостям</span>
          <Link to="/search" className="text-muted-foreground hover:text-foreground">
            Поиск жилья
          </Link>
          <Link to="/trips" className="text-muted-foreground hover:text-foreground">
            Мои поездки
          </Link>
          <Link to="/favorites" className="text-muted-foreground hover:text-foreground">
            Избранное
          </Link>
        </div>
        <div className="flex flex-col gap-2 text-sm">
          <span className="font-medium text-foreground">Хозяевам</span>
          <Link
            to="/host/listings"
            className="text-muted-foreground hover:text-foreground"
          >
            Мои объекты
          </Link>
          <Link
            to="/host/bookings"
            className="text-muted-foreground hover:text-foreground"
          >
            Входящие брони
          </Link>
        </div>
      </div>
      <div className="border-t border-border/60">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 text-xs text-muted-foreground sm:px-6 lg:px-8">
          <span>© {new Date().getFullYear()} Domio</span>
          <span>Демонстрационный проект</span>
        </div>
      </div>
    </footer>
  )
}
