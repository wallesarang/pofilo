'use client';
import React from 'react';

export default function Offline() {
  return (
    <main style={{
      minHeight: "100vh",
      display: "flex",
      flexDirection: "column",
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: "#080808",
      color: "#ffffff",
      fontFamily: "system-ui, sans-serif",
      padding: "20px",
      textAlign: "center"
    }}>
      <div style={{
        width: "64px",
        height: "64px",
        borderRadius: "50%",
        backgroundColor: "rgba(255, 107, 26, 0.1)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: "24px"
      }}>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ff6b1a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="1" y1="1" x2="23" y2="23"></line>
          <path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.5"></path>
          <path d="M5 12.5a10.94 10.94 0 0 1 5.83-2.84"></path>
          <path d="M7.34 16.7a14.93 14.93 0 0 1 4.66-2.2"></path>
          <path d="M9 20a17.91 17.91 0 0 1 3-1.08"></path>
          <path d="M12 12.92a10.29 10.29 0 0 1 2.3-1.4"></path>
          <path d="M12 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"></path>
        </svg>
      </div>

      <h1 style={{
        fontSize: "32px",
        fontWeight: 900,
        letterSpacing: "-0.05em",
        margin: "0 0 12px 0",
      }}>
        Connection Lost
      </h1>

      <p style={{
        fontSize: "14px",
        color: "rgba(255,255,255,0.4)",
        maxWidth: "320px",
        lineHeight: 1.6,
        margin: "0 0 32px 0",
        fontWeight: 300
      }}>
        You are currently offline. Check your internet connection and reload the page to reconnect.
      </p>

      <button 
        onClick={() => window.location.reload()}
        style={{
          padding: "12px 32px",
          backgroundColor: "#ff6b1a",
          border: "none",
          borderRadius: "9999px",
          color: "#000000",
          fontSize: "11px",
          fontWeight: 900,
          textTransform: "uppercase",
          letterSpacing: "0.2em",
          cursor: "pointer",
        }}
      >
        Retry Connection
      </button>
    </main>
  );
}
