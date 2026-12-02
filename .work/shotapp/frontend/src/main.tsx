import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./index.css";

// 截圖演示用：?mock=1 時寫入演示會話
if (new URLSearchParams(window.location.search).get("mock") === "1") {
  localStorage.setItem(
    "jobfly_session",
    JSON.stringify({
      access_token: "mock-access-token",
      refresh_token: "mock-refresh-token",
      user: { id: "11111111-1111-1111-1111-111111111111", email: "chen.jiaxing@example.com" },
    }),
  );
  localStorage.setItem("jobfly_lang", "zh");
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
