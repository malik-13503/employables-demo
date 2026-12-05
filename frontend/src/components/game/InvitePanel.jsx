import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Copy, Link2, QrCode, Send, Users, Circle } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { copyText, joinLink, invitationText } from "@/lib/api";
import { MomentumMeter } from "@/components/game/Momentum";

const Btn = ({ onClick, icon: Icon, children, testId }) => (
  <button onClick={onClick} className="flex-1 min-w-[8rem] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/70 hover:bg-slate-800 hover:border-slate-500 px-3 py-2.5 text-xs font-bold uppercase tracking-wide text-white active:scale-95 transition-transform" data-testid={testId}>
    <Icon className="w-4 h-4" aria-hidden="true" />{children}
  </button>
);

export const InvitePanel = ({ code, title }) => {
  const [qr, setQr] = useState(false);
  const copy = async (text, msg) => ((await copyText(text)) ? toast.success(msg) : toast.error("Couldn't copy – please copy manually"));
  return (
    <section className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 sm:p-5" aria-label="Invite participants">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">Room code</p>
      <p className="mt-1 font-num font-black text-4xl tracking-[0.2em] text-amber-300" data-testid="room-code-display">{code}</p>
      <p className="mt-1 text-xs text-slate-500 break-all" data-testid="join-link-display">{joinLink(code)}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Btn icon={Link2} onClick={() => copy(joinLink(code), "Game link copied")} testId="copy-invite-link-button">Copy game link</Btn>
        <Btn icon={Send} onClick={() => copy(invitationText(code, title), "Invitation copied – paste into Teams, email or WhatsApp")} testId="copy-game-invitation-button">Copy invitation</Btn>
        <Btn icon={QrCode} onClick={() => setQr(true)} testId="display-qr-code-button">Display QR code</Btn>
        <Btn icon={Copy} onClick={() => copy(code, "Room code copied")} testId="copy-room-code-button">Copy code</Btn>
      </div>
      <Dialog open={qr} onOpenChange={setQr}>
        <DialogContent className="max-w-xl bg-slate-950 border-slate-700" data-testid="qr-code-dialog">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl text-white">Scan to join THE EMPLOYABLES</DialogTitle>
            <DialogDescription className="text-slate-400">Point your phone camera at the code, or go to the link and enter the room code.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4 py-2">
            <div className="bg-white p-5 rounded-2xl" data-testid="qr-code-container">
              <QRCodeSVG value={joinLink(code)} size={300} level="M" />
            </div>
            <p className="font-num font-black text-5xl tracking-[0.25em] text-amber-300">{code}</p>
            <p className="text-sm text-slate-400 break-all text-center">{joinLink(code)}</p>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
};

export const ParticipantList = ({ players, phase }) => (
  <section className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 sm:p-5" data-testid="participant-list" aria-label="Participants">
    <div className="flex items-center justify-between mb-3">
      <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">Participants</h3>
      <span className="inline-flex items-center gap-1 text-sm font-bold text-white" data-testid="participant-count"><Users className="w-4 h-4" aria-hidden="true" />{players.length}</span>
    </div>
    {players.length === 0 ? <p className="text-sm text-slate-500 py-3">Waiting for people to join…</p> : (
      <ul className="flex flex-wrap gap-2">
        {players.map((p) => (
          <li key={p.nickname} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm emp-rise ${p.answered && phase === "question" ? "bg-emerald-600/25 border-emerald-400/60 text-emerald-100" : "bg-slate-800 border-slate-700 text-slate-200"}`} data-testid={`participant-chip-${p.nickname}`}>
            <Circle className={`w-2 h-2 ${p.active ? "fill-emerald-400 text-emerald-400" : "fill-slate-500 text-slate-500"}`} aria-label={p.active ? "connected" : "not connected"} />
            {p.nickname}{p.answered && phase === "question" ? " ✓" : ""}
            {phase !== "lobby" && <MomentumMeter value={p.momentum} compact testId={`participant-momentum-${p.nickname}`} />}
            {p.boost && <span className="text-[10px] font-bold uppercase tracking-wide text-cyan-200 bg-cyan-500/15 rounded px-1.5 py-0.5" data-testid={`participant-boost-${p.nickname}`}>{p.boost}</span>}
          </li>
        ))}
      </ul>
    )}
  </section>
);
