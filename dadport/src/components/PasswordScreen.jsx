import React, { useState } from "react";

export default function PasswordScreen({ onUnlock }) {
    const [password, setPassword] = useState("");
    const [error, setError] = useState(false);

    const handleSubmit = (e) => {
        e.preventDefault();
        // In Vite, environment variables are exposed on import.meta.env
        const correctPassword = import.meta.env.VITE_SITE_PASSWORD || "dadport";

        if (password === correctPassword) {
            setError(false);
            onUnlock();
        } else {
            setError(true);
            setPassword("");
        }
    };

    return (
        <div className="dadport-root">
            {/* Aurora Background */}
            <div className="background-container">
                <div
                    className="aurora-gradient-1"
                    style={{
                        background: `radial-gradient(circle, #0d9488 0%, transparent 70%)`,
                    }}
                />
                <div
                    className="aurora-gradient-2"
                    style={{
                        background: `radial-gradient(circle, #3b82f6 0%, transparent 70%)`,
                    }}
                />
            </div>

            <div
                style={{
                    minHeight: "100vh",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 20,
                    position: "relative",
                    zIndex: 10,
                }}
            >
                <div
                    className="glass-card"
                    style={{
                        width: "100%",
                        maxWidth: 400,
                        padding: "40px",
                        textAlign: "center",
                        boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.5)",
                        border: "1px solid rgba(255, 255, 255, 0.1)",
                    }}
                >
                    <div
                        style={{
                            display: "inline-block",
                            padding: "4px 12px",
                            borderRadius: 20,
                            background: "rgba(16, 185, 129, 0.1)",
                            border: "1px solid rgba(16, 185, 129, 0.2)",
                            color: "#10b981",
                            fontSize: 11,
                            fontWeight: 600,
                            letterSpacing: "0.5px",
                            marginBottom: 16,
                            fontFamily: "'Inter', sans-serif",
                        }}
                    >
                        SECURE PORTFOLIO
                    </div>

                    <h1
                        style={{
                            color: "#fff",
                            fontSize: 24,
                            fontWeight: 600,
                            marginBottom: 8,
                            fontFamily: "'Inter', sans-serif",
                            letterSpacing: "-0.5px",
                        }}
                    >
                        Retirement Tracker
                    </h1>
                    <p
                        style={{
                            color: "#94a3b8",
                            fontSize: 14,
                            marginBottom: 32,
                            fontFamily: "'Inter', sans-serif",
                        }}
                    >
                        Please enter your password to continue
                    </p>

                    <form onSubmit={handleSubmit}>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => {
                                setPassword(e.target.value);
                                if (error) setError(false);
                            }}
                            placeholder="Enter Password..."
                            autoFocus
                            style={{
                                width: "100%",
                                background: "rgba(0, 0, 0, 0.2)",
                                border: error ? "1px solid #ef4444" : "1px solid rgba(255, 255, 255, 0.1)",
                                borderRadius: 8,
                                padding: "14px 16px",
                                color: "#fff",
                                fontSize: 15,
                                fontFamily: "'JetBrains Mono', monospace",
                                marginBottom: 16,
                                outline: "none",
                                transition: "border-color 0.2s, box-shadow 0.2s",
                                boxShadow: error ? "0 0 0 1px rgba(239, 68, 68, 0.2)" : "none",
                            }}
                        />
                        {error && (
                            <div
                                style={{
                                    color: "#ef4444",
                                    fontSize: 12,
                                    marginBottom: 16,
                                    textAlign: "left",
                                    paddingLeft: 4,
                                    fontFamily: "'Inter', sans-serif",
                                }}
                            >
                                Incorrect password, please try again.
                            </div>
                        )}
                        <button
                            type="submit"
                            style={{
                                width: "100%",
                                background: "linear-gradient(135deg, #10b981 0%, #0d9488 100%)",
                                border: "none",
                                borderRadius: 8,
                                padding: "14px",
                                color: "#fff",
                                fontSize: 14,
                                fontWeight: 600,
                                cursor: "pointer",
                                fontFamily: "'Inter', sans-serif",
                                boxShadow: "0 4px 14px 0 rgba(16, 185, 129, 0.39)",
                                transition: "transform 0.1s, opacity 0.2s",
                            }}
                            onMouseDown={(e) => (e.currentTarget.style.transform = "scale(0.98)")}
                            onMouseUp={(e) => (e.currentTarget.style.transform = "scale(1)")}
                            onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
                        >
                            Unlock Dashboard
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}
