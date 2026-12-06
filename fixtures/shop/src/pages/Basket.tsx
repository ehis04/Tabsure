import { Link } from 'react-router-dom'
import { Header } from '../Header.js'

export function Basket() {
  return (
    <>
      <Header />
      <main id="main">
        <h1>Basket</h1>
        <table className="basket-table">
          <caption>Items you have added</caption>
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Price</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Thermal Mug</td>
              <td>18.00 EUR</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td>18.00 EUR</td>
            </tr>
          </tfoot>
        </table>
        <p>
          <Link to="/">Back to products</Link>
        </p>
      </main>
    </>
  )
}
