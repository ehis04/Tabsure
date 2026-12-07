import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { defectEnabled } from '../defects.js'
import { Header } from '../Header.js'
import { PRODUCTS } from './ProductList.js'

export function Product() {
  const missingAlt = defectEnabled('logo-alt-missing')
  const unnamedButton = defectEnabled('add-to-basket-unnamed')
  const unannouncedStatus = defectEnabled('basket-status-unannounced')
  const [added, setAdded] = useState(false)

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
