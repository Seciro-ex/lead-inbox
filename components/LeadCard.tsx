"use client";

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CallIcon from "@mui/icons-material/Call";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import EmailIcon from "@mui/icons-material/EmailOutlined";
import IndustryIcon from "@mui/icons-material/BusinessCenterOutlined";
import PaymentsIcon from "@mui/icons-material/PaymentsOutlined";
import PhoneIcon from "@mui/icons-material/PhoneOutlined";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import { formatPhone, phoneDigits, SCORES, STATUSES, type Lead, type Status } from "@/lib/leads";

export const SCORE_COLOR = { hot: "error", warm: "warning", cold: "info" } as const;

const LONG_GOAL = 280;
const LONG_GOAL_IN_GRID = 120;

export function duration(ms: number) {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ${minutes % 60} min`;
  return `${Math.floor(hours / 24)} d ${hours % 24} h`;
}

function Detail({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <Box component="li" sx={{ display: "flex", gap: 1, alignItems: "flex-start", color: "text.secondary" }}>
      <Box aria-label={label} role="img" sx={{ display: "flex", mt: "1px", "& svg": { fontSize: 18 } }}>{icon}</Box>
      <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>{children}</Typography>
    </Box>
  );
}

type Props = {
  lead: Lead;
  now: number;
  fresh: boolean;
  scoring: boolean;
  /** Narrow card for the grid view: everything in one column. */
  compact: boolean;
  onStatus: (status: Status) => void;
  onScore: () => void;
  onCopy: (text: string) => void;
  onCall: (event: React.MouseEvent) => void;
};

export default function LeadCard({ lead, now, fresh, scoring, compact, onStatus, onScore, onCopy, onCall }: Props) {
  const [expanded, setExpanded] = useState(false);
  const created = Date.parse(lead.created_at);
  const age = now - created;
  const waiting = lead.status === "new";
  const urgency = !waiting ? "default" : age < 5 * 60_000 ? "success" : age < 30 * 60_000 ? "warning" : "error";
  const timer = waiting
    ? `Gaida ${duration(age)}`
    : lead.contacted_at
      ? `Piezvanīts pēc ${duration(Date.parse(lead.contacted_at) - created)}`
      : `Ienāca pirms ${duration(age)}`;
  // A brand-new lead has no score for a few seconds while the AI works.
  const pending = scoring || (!lead.score && age < 60_000);
  const stripe = lead.score ? `${SCORE_COLOR[lead.score]}.main` : "divider";
  const limit = compact ? LONG_GOAL_IN_GRID : LONG_GOAL;
  const long = lead.goal.length > limit;

  return (
    <Paper
      component="article"
      variant="outlined"
      aria-label={lead.name}
      sx={{
        borderLeft: "8px solid",
        borderLeftColor: stripe,
        p: { xs: 2, sm: 2.5 },
        bgcolor: lead.status === "irrelevant" ? "#F7F8FA" : "background.paper",
        boxShadow: fresh ? "0 0 0 3px #FFB020" : "none",
      }}
    >
      <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
        {lead.score ? (
          <Chip label={SCORES[lead.score]} color={SCORE_COLOR[lead.score]} sx={{ fontWeight: 700 }} />
        ) : pending ? (
          <Chip label="AI vērtē…" icon={<CircularProgress size={14} />} variant="outlined" />
        ) : (
          <Button size="small" variant="outlined" onClick={onScore}>Novērtēt ar AI</Button>
        )}
        <Chip icon={<AccessTimeIcon />} label={timer} color={urgency} variant="outlined" />
      </Stack>

      <Typography variant="h6" component="h2" sx={{ mt: 1.5, lineHeight: 1.3, overflowWrap: "anywhere" }}>{lead.name}</Typography>
      <Typography sx={{ overflowWrap: "anywhere" }}>{lead.company}</Typography>

      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1.5 }}>
        <Button
          href={`tel:+${phoneDigits(lead.phone)}`}
          onClick={onCall}
          variant="contained"
          color="success"
          size="large"
          startIcon={<CallIcon />}
          sx={{ flex: { xs: "1 1 0", sm: compact ? "1 1 0" : "0 0 180px" } }}
        >
          Zvanīt
        </Button>
        <Tooltip title="Rakstīt WhatsApp">
          <Button href={`https://wa.me/${phoneDigits(lead.phone)}`} target="_blank" rel="noopener" variant="outlined" aria-label="Rakstīt WhatsApp">
            <WhatsAppIcon />
          </Button>
        </Tooltip>
        <Tooltip title="Rakstīt e-pastu">
          <Button href={`mailto:${lead.email}`} variant="outlined" aria-label="Rakstīt e-pastu">
            <EmailIcon />
          </Button>
        </Tooltip>
        <TextField
          select
          size="small"
          label="Statuss"
          value={lead.status}
          onChange={(event) => onStatus(event.target.value as Status)}
          slotProps={{ select: { native: true }, htmlInput: { "aria-label": `Statuss: ${lead.name}` } }}
          sx={{ flex: { xs: "1 1 100%", sm: compact ? "1 1 100%" : "0 0 230px" }, ml: { sm: "auto" }, mt: { xs: 1, sm: compact ? 1 : 0 }, "& .MuiInputBase-root": { minHeight: 46 } }}
        >
          {Object.entries(STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </TextField>
      </Box>

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: compact ? "minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))" }, columnGap: 3, rowGap: 2, mt: 2 }}>
        <Box>
          <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 0.5 }}>
            <Detail icon={<IndustryIcon />} label="Nozare">{lead.industry}</Detail>
            <Detail icon={<PaymentsIcon />} label="Mēneša apgrozījums">{lead.revenue} mēnesī</Detail>
            <Detail icon={<PhoneIcon />} label="Telefons">{formatPhone(lead.phone)}</Detail>
            <Detail icon={<EmailIcon />} label="E-pasts">{lead.email}</Detail>
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>Ko vēlas sasniegt</Typography>
          <Typography sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {long && !expanded ? `${lead.goal.slice(0, limit)}…` : lead.goal}
          </Typography>
          {long && (
            <Button size="small" onClick={() => setExpanded(!expanded)} aria-expanded={expanded} sx={{ px: 0 }}>
              {expanded ? "Rādīt mazāk" : "Rādīt visu"}
            </Button>
          )}
        </Box>

        <Box sx={{ order: { xs: -1, md: compact ? -1 : 0 }, display: lead.score_reason || lead.opener ? "block" : "none" }}>
          {lead.score_reason && (
            <>
              <Typography variant="body2" color="text.secondary">AI vērtējums</Typography>
              <Typography sx={{ mb: 1.5 }}>{lead.score_reason}</Typography>
            </>
          )}
          {lead.opener && (
            <Box sx={{ p: 1.5, pr: 0.5, bgcolor: "#EEF1FD", borderRadius: 1, display: "flex", gap: 0.5 }}>
              <Box sx={{ flex: 1 }}>
                <Typography variant="body2" color="text.secondary">Ar ko sākt sarunu</Typography>
                <Typography sx={{ fontWeight: 500 }}>{lead.opener}</Typography>
              </Box>
              <Tooltip title="Kopēt">
                <IconButton aria-label="Kopēt teikumu" onClick={() => onCopy(lead.opener!)} sx={{ alignSelf: "center" }}>
                  <ContentCopyIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
          )}
        </Box>
      </Box>

    </Paper>
  );
}
