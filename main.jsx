
import React from "react";
import { createRoot } from "react-dom/client";

import App from "./App.jsx";
import "./styles.css";

// Find the root element in index.html
const rootElement = document.getElementById("root");

// Make sure the root element exists
if (!rootElement) {
  throw new Error(
    'Root element was not found. Check that index.html contains <div id="root"></div>.'
  );
}

// Create the React application
const root = createRoot(rootElement);

// Render the application
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
