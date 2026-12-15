"use client";

import LogoutIcon from "@mui/icons-material/Logout";
import SearchIcon from "@mui/icons-material/Search";
import GridViewIcon from "@mui/icons-material/GridViewOutlined";
import ListViewIcon from "@mui/icons-material/ViewAgendaOutlined";
import Alert from "@mui/material/Alert";
import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Snackbar from "@mui/material/Snackbar";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Toolbar from "@mui/material/Toolbar";
import Tooltip from "@mui/material/Tooltip";
import useMediaQuery from "@mui/material/useMediaQuery";
import type { Theme } from "@mui/material/styles";
import Typography from "@mui/material/Typography";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import CallDialog from "@/components/CallDialog";
import LeadCard, { SCORE_COLOR } from "@/components/LeadCard";
import { phoneDigits, SCORES, STATUSES, type Lead, type Score, type Status } from "@/lib/leads";

const POLL_MS = 4_000;

// tel: links only dial on a phone.
const isPhone = () => /Android.*Mobile|iPhone|iPod|Windows Phone/i.test(navigator.userAgent);

type View = "list" | "grid";

// The chosen view is remembered in this browser.
const VIEW_KEY = "inbox-view";
const savedView = (): View => (localStorage.getItem(VIEW_KEY) === "grid" ? "grid" : "list");
function subscribeView(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}
function saveView(view: View) {
  localStorage.setItem(VIEW_KEY, view);
  window.dispatchEvent(new Event("storage"));
}

export default function Inbox() {
  const router = useRouter();
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status | null>(null);
  const [score, setScore] = useState<Score | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [scoring, setScoring] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState("");
  const [calling, setCalling] = useState<Lead | null>(null);
  const view = useSyncExternalStore(subscribeView, savedView, (): View => "list");
  // A phone has room for one column only, so the choice exists on wider screens.
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up("md"));
  const grid = wide && view === "grid";
  const width = grid ? "lg" : "md";
  const [now, setNow] = useState(() => Date.now());
  const known = useRef<Set<string> | null>(null);
  // Bumped on every local change, so a poll that started earlier cannot overwrite it.
  const version = useRef(0);
  const retried = useRef<Set<string>>(new Set());
  const retrying = useRef(false);

  const load = useCallback(async () => {
    const started = version.current;
    try {
      const response = await fetch("/api/leads", { cache: "no-store" });
      if (response.status === 401) return router.refresh();
      if (!response.ok) throw new Error();
      const list: Lead[] = (await response.json()).leads;
      if (started !== version.current) return;

      const added = known.current ? list.filter((lead) => !known.current!.has(lead.id)) : [];
      known.current = new Set(list.map((lead) => lead.id));
      if (added.length) {
        setFresh((current) => new Set([...current, ...added.map((lead) => lead.id)]));
        setToast(`Jauns līds: ${added[0].name}`);
        if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(200);
      }
      setLeads(list);
      setNow(Date.now());
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, [router]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    async function poll() {
      await load();
      if (!stopped) timer = setTimeout(poll, POLL_MS);
    }
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [load]);

  useEffect(() => {
    const lead = leads?.find(
      (item) => !item.score && now - Date.parse(item.created_at) > 90_000 && !retried.current.has(item.id),
    );
    if (!lead || retrying.current) return;
    retrying.current = true;
    retried.current.add(lead.id);
    fetch(`/api/leads/${lead.id}`, { method: "POST" })
      .then(async (response) => {
        if (!response.ok) return;
        const scored: Lead = (await response.json()).lead;
        version.current++;
        setLeads((current) => current?.map((item) => (item.id === scored.id ? scored : item)) ?? null);
      })
      .catch(() => {})
      .finally(() => {
        retrying.current = false;
      });
  }, [leads, now]);

  const waiting = leads?.filter((lead) => lead.status === "new") ?? [];

  useEffect(() => {
    document.title = waiting.length ? `(${waiting.length}) Lead Inbox` : "Lead Inbox";
  }, [waiting.length]);

  function replace(lead: Lead) {
    version.current++;
    setLeads((current) => current?.map((item) => (item.id === lead.id ? lead : item)) ?? null);
  }

  async function changeStatus(lead: Lead, next: Status) {
    replace({ ...lead, status: next });
    setFresh((current) => new Set([...current].filter((id) => id !== lead.id)));
    try {
      const response = await fetch(`/api/leads/${lead.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (!response.ok) throw new Error();
      replace((await response.json()).lead);
      setToast(`Statuss saglabāts: ${STATUSES[next]}`);
    } catch {
      replace(lead);
      setToast("Statusu neizdevās saglabāt. Mēģini vēlreiz.");
    }
  }

  async function rescore(lead: Lead) {
    setScoring((current) => new Set(current).add(lead.id));
    try {
      const response = await fetch(`/api/leads/${lead.id}`, { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      replace(result.lead);
    } catch (error) {
      setToast(error instanceof Error ? error.message : "AI šobrīd neatbild.");
    } finally {
      setScoring((current) => new Set([...current].filter((id) => id !== lead.id)));
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setToast("Nokopēts");
    } catch {
      setToast("Neizdevās nokopēt");
    }
  }

  async function logout() {
    await fetch("/api/auth", { method: "DELETE" });
    router.refresh();
  }

  const needle = query.trim().toLowerCase();
  const digits = needle.replace(/\D/g, "");
  const found = (leads ?? []).filter(
    (lead) =>
      !needle ||
      [lead.name, lead.company, lead.email, lead.industry, lead.goal].join(" ").toLowerCase().includes(needle) ||
      (digits.length > 2 && phoneDigits(lead.phone).includes(digits)),
  );
  // Each filter's counter reflects the search and the other filter.
  const byScore = found.filter((lead) => !score || lead.score === score);
  const byStatus = found.filter((lead) => !status || lead.status === status);
  const visible = byScore.filter((lead) => !status || lead.status === status);
  const hotWaiting = waiting.filter((lead) => lead.score === "hot").length;
  const today = leads?.filter((lead) => new Date(lead.created_at).toDateString() === new Date(now).toDateString()).length ?? 0;

  function clearFilters() {
    setQuery("");
    setStatus(null);
    setScore(null);
  }

  return (
    <>
      <AppBar position="static" elevation={0} sx={{ bgcolor: "#14213D" }}>
        <Container maxWidth={width}>
          <Toolbar disableGutters sx={{ justifyContent: "space-between" }}>
            <Typography variant="h6" component="h1">Lead Inbox</Typography>
            <IconButton color="inherit" aria-label="Iziet" onClick={logout}><LogoutIcon /></IconButton>
          </Toolbar>
          <Stack direction="row" spacing={4} sx={{ pb: 2.5 }}>
            {[
              ["Gaida zvanu", waiting.length],
              ["Karsti gaida", hotWaiting],
              ["Šodien", today],
            ].map(([label, value]) => (
              <Box key={label}>
                <Typography variant="h4" component="p">{value}</Typography>
                <Typography variant="body2" sx={{ opacity: 0.75 }}>{label}</Typography>
              </Box>
            ))}
          </Stack>
        </Container>
      </AppBar>

      <Box sx={{ position: "sticky", top: 0, zIndex: 2, bgcolor: "background.default", borderBottom: 1, borderColor: "divider" }}>
        <Container maxWidth={width} sx={{ py: 1.5 }}>
          <TextField
            id="search"
            size="small"
            type="search"
            placeholder="Meklēt vārdu, uzņēmumu, telefonu"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            sx={{ bgcolor: "background.paper" }}
            slotProps={{
              htmlInput: { "aria-label": "Meklēt" },
              input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> },
            }}
          />
          <Tabs
            value={status ?? "all"}
            onChange={(_, value: Status | "all") => setStatus(value === "all" ? null : value)}
            variant="scrollable"
            // No scroll arrows: when one appeared at an edge, the bar changed width mid-swipe
            // and the selected tab was scrolled back into view, which made the swipe jerk.
            scrollButtons={false}
            aria-label="Filtrēt pēc statusa"
            sx={{ mt: 0.5, "& .MuiTab-root": { minWidth: 0, px: 1.5 } }}
          >
            <Tab value="all" label={`Visi (${byScore.length})`} />
            {(Object.keys(STATUSES) as Status[]).map((key) => (
              <Tab key={key} value={key} label={`${STATUSES[key]} (${byScore.filter((lead) => lead.status === key).length})`} />
            ))}
          </Tabs>
          <Stack direction="row" useFlexGap spacing={1} sx={{ mt: 1, flexWrap: "wrap", alignItems: "center" }}>
            {(Object.keys(SCORES) as Score[]).map((key) => (
              <Chip
                key={key}
                label={`${SCORES[key]} (${byStatus.filter((lead) => lead.score === key).length})`}
                color={SCORE_COLOR[key]}
                variant={score === key ? "filled" : "outlined"}
                aria-pressed={score === key}
                onClick={() => setScore(score === key ? null : key)}
                sx={{ height: 36, borderRadius: 18, bgcolor: score === key ? undefined : "background.paper" }}
              />
            ))}
            <ToggleButtonGroup
              size="small"
              exclusive
              value={view}
              onChange={(_, next: View | null) => next && saveView(next)}
              aria-label="Līdu attēlojums"
              sx={{ ml: "auto", bgcolor: "background.paper", display: { xs: "none", md: "flex" } }}
            >
              <Tooltip title="Saraksts">
                <ToggleButton value="list" aria-label="Saraksts"><ListViewIcon fontSize="small" /></ToggleButton>
              </Tooltip>
              <Tooltip title="Režģis">
                <ToggleButton value="grid" aria-label="Režģis"><GridViewIcon fontSize="small" /></ToggleButton>
              </Tooltip>
            </ToggleButtonGroup>
          </Stack>
        </Container>
      </Box>

      <Container component="main" maxWidth={width} sx={{ py: 2 }}>
        {offline && <Alert severity="warning" sx={{ mb: 2 }}>Nav savienojuma. Mēģinām vēlreiz.</Alert>}
        {leads === null ? (
          <Stack spacing={2} aria-label="Ielādē" aria-busy="true">
            {[0, 1].map((key) => <Skeleton key={key} variant="rounded" height={260} />)}
          </Stack>
        ) : visible.length === 0 ? (
          <Box sx={{ textAlign: "center", py: 8 }}>
            <Typography color="text.secondary">
              {leads.length ? "Šiem filtriem neviens līds neatbilst." : "Vēl nav līdu. Jauns pieteikums parādīsies šeit pats."}
            </Typography>
            {leads.length > 0 && <Button onClick={clearFilters} sx={{ mt: 1 }}>Notīrīt filtrus</Button>}
          </Box>
        ) : (
          <Box
            sx={{
              display: "grid",
              gap: 2,
              gridTemplateColumns: grid ? { md: "repeat(2, minmax(0, 1fr))", lg: "repeat(3, minmax(0, 1fr))" } : "minmax(0, 1fr)",
            }}
          >
            {visible.map((lead) => (
              <LeadCard
                key={lead.id}
                lead={lead}
                now={now}
                fresh={fresh.has(lead.id)}
                scoring={scoring.has(lead.id)}
                compact={grid}
                onStatus={(next) => changeStatus(lead, next)}
                onScore={() => rescore(lead)}
                onCopy={copy}
                onCall={(event) => {
                  if (isPhone()) return;
                  event.preventDefault();
                  setCalling(lead);
                }}
              />
            ))}
          </Box>
        )}
      </Container>

      <CallDialog lead={calling} onClose={() => setCalling(null)} onCopy={copy} />

      <Snackbar
        open={Boolean(toast)}
        message={toast}
        autoHideDuration={4000}
        onClose={() => setToast("")}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      />
    </>
  );
}
