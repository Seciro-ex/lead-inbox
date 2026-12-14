"use client";

import CssBaseline from "@mui/material/CssBaseline";
import { createTheme, ThemeProvider } from "@mui/material/styles";

const heading = { fontFamily: "var(--font-heading), sans-serif", fontWeight: 700, letterSpacing: "-0.01em" };

const theme = createTheme({
  palette: {
    primary: { main: "#2747D9" },
    text: { primary: "#14213D", secondary: "#56607A" },
    background: { default: "#F2F4F9", paper: "#FFFFFF" },
    // Lead temperature is the one thing the inbox must show at a glance.
    error: { main: "#D0213A" },
    warning: { main: "#A35700" },
    info: { main: "#2A6F9E" },
    success: { main: "#1F7A4D" },
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: "var(--font-body), sans-serif",
    h1: heading,
    h2: heading,
    h3: heading,
    h4: heading,
    h5: heading,
    h6: heading,
    button: { textTransform: "none", fontWeight: 600 },
  },
  components: {
    MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { minHeight: 44 } } },
    MuiTextField: { defaultProps: { fullWidth: true } },
  },
});

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}
