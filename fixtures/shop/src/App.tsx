import { Route, Routes } from 'react-router-dom'
import { Basket } from './pages/Basket.js'
import { Product } from './pages/Product.js'
import { ProductList } from './pages/ProductList.js'

export function App() {
  return (
    <Routes>
      <Route path="/" element={<ProductList />} />
      <Route path="/products/:id" element={<Product />} />
      <Route path="/basket" element={<Basket />} />
    </Routes>
  )
}
