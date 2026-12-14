"use client";

import LockIcon from "@mui/icons-material/LockOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export default function PinGate() {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [opening, startTransition] = useTransition();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSending(true);
    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      if (response.ok) return startTransition(() => router.refresh());
      setError((await response.json().catch(() => ({}))).error ?? "Neizdevās ienākt");
      // Select the wrong PIN so the next one can be typed over it.
      (document.getElementById("pin") as HTMLInputElement | null)?.select();
    } catch {
      setError("Nav savienojuma. Mēģini vēlreiz.");
    } finally {
      setSending(false);
    }
  }

  return (
    <Box component="main" sx={{ minHeight: "100dvh", display: "grid", placeItems: "center", p: 2, bgcolor: "#14213D" }}>
      <Paper component="form" onSubmit={submit} sx={{ p: 4, width: "100%", maxWidth: 360 }}>
        <Stack spacing={2}>
          <LockIcon color="primary" sx={{ fontSize: 40 }} />
          <Typography variant="h4" component="h1">Lead Inbox</Typography>
          <TextField
            id="pin"
            label="PIN kods"
            type="password"
            value={pin}
            onChange={(event) => { setPin(event.target.value); setError(""); }}
            error={Boolean(error)}
            helperText={error}
            autoFocus
            slotProps={{ htmlInput: { inputMode: "numeric", autoComplete: "current-password" } }}
          />
          <Button type="submit" variant="contained" size="large" loading={sending || opening} disabled={!pin}>
            Atvērt
          </Button>
        </Stack>
      </Paper>
    </Box>
  );
}
