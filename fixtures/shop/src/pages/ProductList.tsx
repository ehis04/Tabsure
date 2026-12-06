import { useState } from 'react'
import { Link } from 'react-router-dom'
import { defectEnabled } from '../defects.js'
import { Header } from '../Header.js'

export interface ProductSummary {
  id: string
  name: string
  price: string
}

export const PRODUCTS: readonly ProductSummary[] = [
  { id: '123', name: 'Thermal Mug', price: '18.00' },
  { id: '124', name: 'Desk Lamp', price: '34.50' },
  { id: '125', name: 'Notebook', price: '7.25' },
]

export function ProductList() {
  const lowContrast = defectEnabled('price-contrast-low')
  const cardDiv = defectEnabled('product-card-div')
  const outlineNone = defectEnabled('product-link-outline-none')
  const [added, setAdded] = useState<string[]>([])

  return (
    <>
      <Header />
      <main id="main">
        <h1>Products</h1>
        <ul className="product-grid">
          {PRODUCTS.map((product) => (
            <li key={product.id} className="product-card">
              <h2>{product.name}</h2>
              <p className={lowContrast ? 'price price--low-contrast' : 'price'}>
                {product.price} EUR
              </p>
              <p>
                <Link
                  to={`/products/${product.id}`}
                  className={outlineNone ? 'link--no-outline' : undefined}
                >
                  View {product.name}
                </Link>
              </p>
              {cardDiv ? (
                /* Defect product-card-div: a clickable div, unreachable by keyboard. */
                <div className="card-action" onClick={() => setAdded([...added, product.id])}>
                  Add {product.name} to basket
                </div>
              ) : (
                <button
                  type="button"
                  className="card-action"
                  onClick={() => setAdded([...added, product.id])}
                >
                  Add {product.name} to basket
                </button>
              )}
            </li>
          ))}
        </ul>
      </main>
    </>
  )
}
