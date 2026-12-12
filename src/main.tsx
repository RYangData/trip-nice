import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource/gilda-display/latin-400.css'
import '@fontsource/gilda-display/latin-ext-400.css'
import '@fontsource-variable/nunito-sans/wght.css'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
