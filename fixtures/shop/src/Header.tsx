import { Link } from 'react-router-dom'
import { defectEnabled } from './defects.js'

/**
 * The header. Two seeded defects live here: the basket link can render as an
 * icon with no text (basket-link-empty), and the header can be sticky so it
 * covers focused elements (sticky-header-obscures-focus).
 */
export function Header() {
  const sticky = defectEnabled('sticky-header-obscures-focus')

  return (
    <header className={sticky ? 'site-header site-header--sticky' : 'site-header'}>
      <p className="site-title">
        <Link to="/">Tabsure Shop</Link>
      </p>
      <nav aria-label="Site">
        <ul>
          <li>
            <Link to="/">Home</Link>
          </li>
          <li>
            {defectEnabled('basket-link-empty') ? (
              /* Defect basket-link-empty: an icon-only link. The icon is a
                 CSS background image, which never becomes an accessible
                 name — that is the point of the defect. */
              <Link to="/basket" className="icon-basket" />
            ) : (
              <Link to="/basket">Basket</Link>
            )}
          </li>
        </ul>
      </nav>
    </header>
  )
}
