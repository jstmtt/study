import React, { useState, useEffect } from "react";
import Dadport from "./Dadport";
import PasswordScreen from "./components/PasswordScreen";
import "./styles.css"; // Ensures your neon styling loads!

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return sessionStorage.getItem("dadport_auth") === "true";
  });

  const handleUnlock = () => {
    sessionStorage.setItem("dadport_auth", "true");
    setIsAuthenticated(true);
  };

  if (!isAuthenticated) {
    return <PasswordScreen onUnlock={handleUnlock} />;
  }

  return <Dadport />;
}