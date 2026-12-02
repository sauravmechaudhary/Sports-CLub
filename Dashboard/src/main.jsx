import "./index.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";

import { App } from "./App";
import { AuthProvider } from "./context/AuthContext";
import { IntlProvider } from "./i18n/IntlProvider";
import { IN_POPUP } from "./lib/embed";

// Inside the website's login pop-up the page is see-through (see index.css).
if (IN_POPUP) document.documentElement.classList.add("in-popup");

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
