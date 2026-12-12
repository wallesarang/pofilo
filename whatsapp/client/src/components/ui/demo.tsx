import React from "react";
import { BrowserRouter } from "react-router-dom";
import { LoginPage } from "./sign-in-page";

export default function Demo() {
  return (
    <BrowserRouter>
      <LoginPage />
    </BrowserRouter>
  );
}
