import "./styles/index.css";
import { ActionFeedback } from "./components/ActionFeedback";
import React, { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";

const Application = lazy(() => import("./pages/LiveOperations"));

createRoot(document.getElementById("ticket-app")!).render(
  <HashRouter>
    <ActionFeedback />
    <Suspense fallback={<p role="status">読み込み中…</p>}>
      <Application />
    </Suspense>
  </HashRouter>,
);
