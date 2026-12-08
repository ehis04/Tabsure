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
  { id: '126', name: 'Pen Set', price: '9.00' },
  { id: '127', name: 'Canvas Tote', price: '12.50' },
  { id: '128', name: 'Water Bottle', price: '15.75' },
  { id: '129', name: 'Wireless Charger', price: '29.99' },
  { id: '130', name: 'Desk Organiser', price: '22.00' },
  { id: '131', name: 'Travel Umbrella', price: '16.40' },
]

export function ProductList() {
  const lowContrast = defectEnabled('price-contrast-low')
  const cardDiv = defectEnabled('product-card-div')
  const outlineNone = defectEnabled('product-link-outline-none')
  const orderReversed = defectEnabled('product-order-reversed')

  return (
    <>
      <Header />
      <main id="main">
        <h1>Products</h1>
        <p>Nine small things for a tidy desk. Free delivery over 30 EUR.</p>
        <ul className={orderReversed ? 'product-grid product-grid--reversed' : 'product-grid'}>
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
                /* Defect product-card-div: a clickable div, unreachable by
                   keyboard. The pointer handler is what the walk layer will
                   detect; the action itself is a no-op demo. */
                <div className="card-action" onClick={() => undefined}>
                  Add {product.name} to basket
                </div>
              ) : (
                <button type="button" className="card-action">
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
