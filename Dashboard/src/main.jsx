import "./index.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";

import { App } from "./App";
import { AuthProvider } from "./context/AuthContext";
import { IntlProvider } from "./i18n/IntlProvider";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <IntlProvider>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </IntlProvider>
  </StrictMode>,
);
