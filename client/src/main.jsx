import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import {
  installNativeApiInterceptor,
  prefetchCoreApis,
} from "./lib/apiConfig.js";
import App from "./App.jsx";

installNativeApiInterceptor();
prefetchCoreApis();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
