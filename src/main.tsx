import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { AppProvider } from './context/AppContext'
import { CartProvider } from './context/CartContext'
import { WishlistProvider } from './context/WishlistContext'
import { CategoryTreeProvider } from './context/CategoryTreeContext'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <AppProvider>
        <WishlistProvider>
          <CartProvider>
            <CategoryTreeProvider>
              <App />
            </CategoryTreeProvider>
          </CartProvider>
        </WishlistProvider>
      </AppProvider>
    </HashRouter>
  </React.StrictMode>,
)
