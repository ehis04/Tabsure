import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { defectEnabled } from '../defects.js'
import { Header } from '../Header.js'
import { PRODUCTS } from './ProductList.js'

const DELIVERY_DAYS = ['Mon 7', 'Tue 8', 'Wed 9']

export function Product() {
  const missingAlt = defectEnabled('logo-alt-missing')
  const unnamedButton = defectEnabled('add-to-basket-unnamed')
  const unannouncedStatus = defectEnabled('basket-status-unannounced')
  const trappingPicker = defectEnabled('delivery-picker-trap')
  const [added, setAdded] = useState(false)
  const [day, setDay] = useState<string | null>(null)

  const { id } = useParams()
  const product = PRODUCTS.find((candidate) => candidate.id === id)

  if (product === undefined) {
    return (
      <>
        <Header />
        <main id="main">
          <h1>Product not found</h1>
          <p>
            <Link to="/">Back to products</Link>
          </p>
        </main>
      </>
    )
  }

  return (
    <>
      <Header />
      <main id="main">
        {missingAlt ? (
          /* Defect logo-alt-missing: the logo has no text alternative. */
          <img src="/logo.svg" width="120" height="40" />
        ) : (
          <img src="/logo.svg" alt="Tabsure Shop" width="120" height="40" />
        )}
        <h1>{product.name}</h1>
        <p>Small, useful, and built to last. Free delivery over 30 EUR.</p>
        <p className="price">{product.price} EUR</p>
        <div
          id="delivery-picker"
          role="group"
          aria-label="Delivery day"
          onKeyDown={
            trappingPicker
              ? (event) => {
                  /* Defect delivery-picker-trap: Tab cycles within the
                     picker forever and Escape is captured too — a keyboard
                     user cannot leave. */
                  if (event.key === 'Tab' || event.key === 'Escape') {
                    event.preventDefault()
                    const cells = document.querySelectorAll<HTMLElement>(
                      '#delivery-picker button',
                    )
                    const active = document.activeElement
                    const current =
                      active === null ? -1 : [...cells].indexOf(active as HTMLElement)
                    const total = cells.length
                    const next = event.shiftKey
                      ? (current + total - 1) % total
                      : (current + 1) % total
                    cells[next]?.focus()
                  }
                }
              : undefined
          }
        >
          {DELIVERY_DAYS.map((label) => (
            <button
              key={label}
              type="button"
              aria-pressed={day === label}
              onClick={() => setDay(label)}
            >
              {label}
            </button>
          ))}
        </div>
        <p>
          {unnamedButton ? (
            /* Defect add-to-basket-unnamed: icon-only, no accessible name. */
            <button type="button" className="icon-add" onClick={() => setAdded(true)} />
          ) : (
            <button type="button" onClick={() => setAdded(true)}>
              Add to basket
            </button>
          )}
        </p>
        {added === true ? (
          unannouncedStatus ? (
            /* Defect basket-status-unannounced: no live region, so screen
               readers do not announce the status change. */
            <p className="status">Added to basket</p>
          ) : (
            <p role="status">Added to basket</p>
          )
        ) : null}
        <p>
          <Link to="/basket">Go to basket</Link>
        </p>
      </main>
    </>
  )
}
