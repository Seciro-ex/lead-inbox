"use client";

import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Typography from "@mui/material/Typography";
import { formatPhone, type Lead } from "@/lib/leads";

/** A computer cannot place the call, so say that and hand over the number instead. */
export default function CallDialog({ lead, onClose, onCopy }: { lead: Lead | null; onClose: () => void; onCopy: (text: string) => void }) {
  return (
    <Dialog open={Boolean(lead)} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="call-title">
      <DialogTitle id="call-title">Zvanīt var tikai no telefona</DialogTitle>
      {lead && (
        <DialogContent>
          <Typography color="text.secondary">
            Poga “Zvanīt” darbojas tikai telefonā. Atver inbox telefonā vai sastādi numuru pats.
          </Typography>
          <Typography sx={{ mt: 2 }}>{lead.name}, {lead.company}</Typography>
          <Typography variant="h4" component="p" sx={{ userSelect: "all" }}>{formatPhone(lead.phone)}</Typography>
        </DialogContent>
      )}
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Aizvērt</Button>
        <Button
          variant="contained"
          onClick={() => {
            if (lead) onCopy(formatPhone(lead.phone));
            onClose();
          }}
        >
          Kopēt numuru
        </Button>
      </DialogActions>
    </Dialog>
  );
}
