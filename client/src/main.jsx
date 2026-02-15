import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

// We removed <React.StrictMode> to stop the double-counting issue
ReactDOM.createRoot(document.getElementById('root')).render(
    <App />
)