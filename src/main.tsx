import React from 'react';
import ReactDOM from 'react-dom/client';
import * as THREE from 'three';
import App from './App';
import { resolvePublicUrl } from './utils/publicUrl';
import './index.css';

// Ensure all Three.js / GLTF / HDRI public asset URLs work on both root domains and GitHub Pages subpaths
THREE.DefaultLoadingManager.setURLModifier(resolvePublicUrl);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
