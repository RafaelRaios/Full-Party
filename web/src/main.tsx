import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { DemoBanner } from "./demo/DemoBanner";
import { demoBase, isDemo } from "./demo/mode";
import "./i18n";
import "./index.css";
import { AdminPage } from "./pages/AdminPage";
import { HomePage } from "./pages/HomePage";
import { SignupPage } from "./pages/SignupPage";

const queryClient = new QueryClient();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      {/* Under /demo the same pages run on mocked data (src/demo). */}
      <BrowserRouter basename={isDemo ? demoBase : undefined}>
        {isDemo && <DemoBanner />}
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/cadastro" element={<SignupPage />} />
          <Route path="/admin" element={<AdminPage />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
