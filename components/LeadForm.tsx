"use client";

import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Grid from "@mui/material/Grid";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useEffect, useRef, useState } from "react";
import { formatPhone, INDUSTRIES, REVENUES } from "@/lib/leads";
import { leadSchema, type LeadInput } from "@/lib/validation";

type Field = keyof LeadInput;

const EMPTY: Record<Field, string> = {
  name: "", phone: "", email: "", company: "", industry: "", revenue: "", goal: "",
};

export default function LeadForm() {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [failure, setFailure] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const confirmation = useRef<HTMLHeadingElement>(null);

  // On a phone the button sits far down the page; move to the confirmation.
  useEffect(() => {
    if (sent) confirmation.current?.focus();
  }, [sent]);

  const field = (name: Field, label: string) => ({
    name,
    label,
    id: name,
    value: values[name],
    error: Boolean(errors[name]),
    helperText: errors[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      setValues((current) => ({ ...current, [name]: event.target.value }));
      setErrors((current) => ({ ...current, [name]: undefined }));
    },
  });

  function showErrors(fields: Partial<Record<Field, string[]>>) {
    const next = Object.fromEntries(Object.entries(fields).map(([key, list]) => [key, list?.[0]]));
    setErrors(next);
    const first = (Object.keys(EMPTY) as Field[]).find((key) => next[key]);
    if (first) document.getElementById(first)?.focus();
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure("");

    const parsed = leadSchema.safeParse(values);
    if (!parsed.success) {
      const fields: Partial<Record<Field, string[]>> = {};
      for (const issue of parsed.error.issues) (fields[issue.path[0] as Field] ??= []).push(issue.message);
      return showErrors(fields);
    }

    setSending(true);
    try {
      const website = new FormData(event.currentTarget).get("website");
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...parsed.data, website }),
      });
      const result = await response.json().catch(() => ({}));
      if (response.status === 422) return showErrors(result.fields);
      if (!response.ok) throw new Error(result.error);
      setSent(true);
    } catch (error) {
      setFailure(
        error instanceof Error && error.message && !(error instanceof TypeError)
          ? error.message
          : "Neizdevās nosūtīt. Pārbaudi internetu un mēģini vēlreiz.",
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <Box component="main" sx={{ minHeight: "100dvh", display: "flex", flexDirection: { xs: "column", md: "row" } }}>
      <Box
        sx={{
          bgcolor: "#14213D",
          color: "#fff",
          px: { xs: 3, md: 7 },
          py: { xs: 4, md: 8 },
          width: { md: "42%" },
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        <Typography variant="h1" sx={{ fontSize: { xs: "2.1rem", md: "3.4rem" }, lineHeight: 1.08, maxWidth: 460 }}>
          Vairāk klientu tavam uzņēmumam
        </Typography>
        <Typography sx={{ mt: 2, fontSize: { xs: "1rem", md: "1.15rem" }, opacity: 0.82, maxWidth: 420 }}>
          Pastāsti par savu biznesu. Aizpildīt var vienā minūtē, un mēs tev piezvanīsim.
        </Typography>
      </Box>

      <Box sx={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", p: { xs: 2, md: 5 } }}>
        <Paper variant="outlined" sx={{ width: "100%", maxWidth: 620, p: { xs: 2.5, sm: 4 } }}>
          {sent ? (
            <Stack spacing={2} sx={{ alignItems: "flex-start", py: 3 }} role="status">
              <CheckCircleIcon color="success" sx={{ fontSize: 56 }} />
              <Typography ref={confirmation} tabIndex={-1} variant="h4" component="h2" sx={{ outline: "none", scrollMarginTop: 80 }}>
                Pieteikums saņemts
              </Typography>
              <Typography color="text.secondary">
                Paldies, {values.name.trim().split(" ")[0]}! Mēs piezvanīsim uz{" "}
                <Box component="span" sx={{ whiteSpace: "nowrap" }}>{formatPhone(values.phone)}</Box>.
              </Typography>
              <Button variant="outlined" onClick={() => { setValues(EMPTY); setSent(false); }}>
                Nosūtīt vēl vienu
              </Button>
            </Stack>
          ) : (
            <Box component="form" onSubmit={submit} noValidate>
              <Typography variant="h5" component="h2" sx={{ mb: 3 }}>Piesaki konsultāciju</Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField {...field("name", "Vārds")} autoComplete="name" />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField {...field("phone", "Telefons")} type="tel" autoComplete="tel" placeholder="+371 20000000" />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField {...field("email", "E-pasts")} type="email" autoComplete="email" />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField {...field("company", "Uzņēmums")} autoComplete="organization" />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField {...field("industry", "Nozare")} select slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}>
                    <option value="" disabled>Izvēlies</option>
                    {INDUSTRIES.map((item) => <option key={item}>{item}</option>)}
                  </TextField>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField {...field("revenue", "Mēneša apgrozījums")} select slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}>
                    <option value="" disabled>Izvēlies</option>
                    {REVENUES.map((item) => <option key={item}>{item}</option>)}
                  </TextField>
                </Grid>
                <Grid size={12}>
                  <TextField
                    {...field("goal", "Ko vēlies sasniegt?")}
                    multiline
                    minRows={3}
                    placeholder="Piemēram: 30 jauni pieteikumi mēnesī līdz vasarai"
                  />
                </Grid>
              </Grid>

              {/* Honeypot, hidden from people. */}
              <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999 }} />

              {failure && <Alert severity="error" sx={{ mt: 2 }}>{failure}</Alert>}
              <Button type="submit" variant="contained" size="large" fullWidth loading={sending} sx={{ mt: 3, minHeight: 52 }}>
                Nosūtīt pieteikumu
              </Button>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
                Tavus datus izmantosim tikai, lai ar tevi sazinātos un sagatavotos sarunai.
              </Typography>
            </Box>
          )}
        </Paper>
      </Box>
    </Box>
  );
}
