import React from "react";
import ReactDOM from "react-dom/client";
// Atkinson Hyperlegible: designed by the Braille Institute to be easy to read for people with low vision.
// Self-hosted, so no visitor data goes to a font service.
import "@fontsource/atkinson-hyperlegible/latin-400.css";
import "@fontsource/atkinson-hyperlegible/latin-700.css";
import "@/index.css";
import App from "@/App";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
