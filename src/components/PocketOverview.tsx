"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Eye, EyeOff, Pause, Play, Shuffle } from "lucide-react";
import { useMoney } from "./Money";
import { usePrivacy } from "./PrivacyMask";
import { plotAmounts, type OverviewTrend } from "@/lib/overview-trend";
import s from "./PocketOverview.module.css";

const scenes = [
  ["Cherry blossom","#874569","#ffc4ce","#be7396"],
  ["Northern lights","#12534f","#7bf3cc","#42b7a9"],
  ["First light","#ac644a","#ffda86","#e99871"],
  ["Moonlit lake","#334d87","#d8e4ff","#728cd1"],
  ["Rolling hills","#396744","#dbf09d","#94be67"],
  ["City lights","#593d77","#ffce99","#ae7bc7"],
  ["Ocean breeze","#116384","#bcefff","#51c1cc"],
];
type Props = {
  day: string;
  picture: {income: number | null; spent: number; left: number | null; slices: {label:string; amount:number}[]};
  trend: OverviewTrend | null;
};
const palette = ["#42cfa1","#8399fa","#efb45e","#e18496","#66b9cf","#b49ade"];

function Landscape({index}: {index:number}) {
  const [, sky, light, ridge] = scenes[index];
  return <div className={s.sky} style={{background:"linear-gradient(120deg, #0d2226 14%, " + sky + ")"}} aria-hidden="true">
    <svg viewBox="0 0 600 240" preserveAspectRatio="xMaxYMax slice" className={s.art}>
      <circle cx="436" cy="107" r="90" fill={light} opacity=".06" />
      <circle cx="436" cy="107" r="59" fill={light} opacity=".11" />
      <circle className={s.orb} cx="436" cy="107" r="34" fill={light} />
      {index === 1 && <path className={s.orb} d="M54 0Q180 143 315 50 T600 10 L600 55Q470 1 322 81T54 0" fill={light} opacity=".15"/>}
      {Array.from({length:28},(_,i) => <circle key={i} cx={132+(i*137)%460} cy={12+(i*47)%110} r={index === 0 ? 3 : i%3 === 0 ? 1.6 : 1} fill={light} opacity={i%2 ? .7 : .38}/>)}
      <path d="M0 210 Q109 123 204 162 T367 145 Q414 114 459 132 T600 99 V240 H0Z" fill={ridge} opacity=".55"/>
      {index === 5 && Array.from({length:18},(_,i) => <rect key={i} x={210+i*23} y={86+(i*47)%61} width={21} height={115} fill="#173042"/>)}
      <path d="M0 195 Q130 220 218 157 T387 147 Q461 183 530 146 L600 125V240H0Z" fill="#0c333c" opacity=".76"/>
      <path d="M0 230 Q151 149 290 193 T480 172 Q535 139 600 153 V240H0Z" fill="#09262c" />
      {(index === 3 || index === 6) && <g><path d="M0 178H600V240H0Z" fill={ridge} opacity=".5"/>{Array.from({length:10},(_,i) => <rect key={i} x={414+i%4*7} y={181+i*6} width={50-i*3} height="2" fill={light} opacity=".5"/>)}</g>}
    </svg>
  </div>;
}

function Trend({data, day}: {data:OverviewTrend | null; day:string}) {
  const { money, dateLabel } = useMoney();
  const [daily, setDaily] = useState(false);
  const [cursor, setCursor] = useState<number | null>(null);
  if (!data || !data.current.length) return <div className={s.panel}><h3>Spending trend</h3><p className={s.note}>{data ? "No activity yet this month." : "Daily totals are unavailable."}</p></div>;
  const current = plotAmounts(data.current, !daily);
  const previous = plotAmounts(data.previous, !daily);
  const last = current.length - 1;
  const i = Math.min(cursor ?? last, last);
  const max = Math.max(1, ...current, ...previous);
  const x = (n:number) => last ? n / last * 300 : 150;
  const y = (v:number) => 96 - v / max * 88;
  const points = (values:number[]) => values.map((v,n) => x(n) + "," + y(v)).join(" ");
  const label = dateLabel(day.slice(0,8) + String(i+1).padStart(2,"0"), {month:"short",day:"numeric"});
  return <div className={s.panel}>
    <div className={s.row}><h3>Spending trend</h3><div className={s.tabs}>
      <button type="button" aria-pressed={!daily} onClick={() => setDaily(false)}>To date</button>
      <button type="button" aria-pressed={daily} onClick={() => setDaily(true)}>Daily</button>
    </div></div>
    <div className={s.value}>{label} · {money(current[i])}</div>
    <svg className={s.chart} viewBox="-5 0 310 103" preserveAspectRatio="none" aria-hidden="true">
      {[8,52,96].map(v => <path key={v} d={"M0 "+v+"h300"} stroke="var(--line)" />)}
      {previous.length > 0 && <polyline points={points(previous)} fill="none" stroke="#9297db" strokeWidth="2.5" strokeDasharray="5 4"/>}
      <polyline points={points(current)} fill="none" stroke="var(--pp-accent)" strokeWidth="3" strokeLinejoin="round"/>
      <path d={"M"+x(i)+" 6v92"} stroke="currentColor" opacity=".24" strokeDasharray="3 3"/>
      {previous[i] != null && <circle cx={x(i)} cy={y(previous[i])} r="3.5" fill="#9297db"/>}
      <circle cx={x(i)} cy={y(current[i])} r="4" fill="var(--pp-accent)"/>
    </svg>
    {last > 0 && <input className={s.range} type="range" aria-label="Day of month" aria-valuetext={label+" "+money(current[i])} min="1" max={last+1} value={i+1} onChange={e => setCursor(Number(e.target.value)-1)} />}
    <p className={s.note} aria-live="polite">{previous[i] == null ? "No prior comparison for this day." : "Dashed line · Prior month, day "+(i+1)+" · "+money(previous[i])}</p>
  </div>;
}

function Breakdown({picture}: Pick<Props,"picture">) {
  const { money } = useMoney();
  const [pick,setPick] = useState<number | null>(null);
  const {spent,slices} = picture;
  let offset = 0;
  const chosen = pick == null ? undefined : slices[pick];
  return <div className={s.panel}>
    <div className={s.row}><h3>Where it went</h3><Link className={s.link} href="/spending">See all <ArrowUpRight size={15}/></Link></div>
    {spent > 0 ? <div className={s.breakdown}>
      <div className={s.ring}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          {slices.map((item,n) => {
            const pct = item.amount / spent * 100;
            const start = offset;
            offset += pct;
            return <circle cx="50" cy="50" r="42" key={n} pathLength="100" fill="none" strokeWidth="11" stroke={palette[n%palette.length]} opacity={!chosen || pick === n ? 1 : .22} strokeDasharray={Math.max(pct*.8,pct-.7)+" 100"} strokeDashoffset={-start}/>;
          })}
        </svg>
        <span aria-live="polite">{chosen ? Math.round(chosen.amount/spent*100)+"%" : "Total"}</span>
      </div>
      <div className={s.list}>{slices.map((item,n) =>
        <button type="button" key={n} aria-pressed={!!chosen && pick === n} onClick={() => setPick(pick === n ? null : n)}>
          <span style={{backgroundColor:palette[n%palette.length]}}/><span>{item.label}</span><strong>{money(item.amount)}</strong>
        </button>)}</div>
    </div> : <p className={s.note}>No spending yet this month.</p>}
  </div>;
}

export function PocketOverview({picture, day, trend}: Props) {
  const {money,dateLabel} = useMoney();
  const weekday = new Date(day+"T00:00:00Z").getUTCDay();
  const [preview,setPreview] = useState(0);
  // Hide and pause are saved device preferences (PrivacyMask.tsx), shared with Data & privacy.
  const {hide:hidden, setHide:setHidden, paused, setPaused} = usePrivacy();
  const router = useRouter();
  // A new local day (midnight, a time zone change, or coming back to a tab left open) reloads the server data.
  // router.refresh keeps client state, so a half-done edit elsewhere on the page is not lost.
  useEffect(() => {
    const local = () => new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
    const check = () => { if (document.visibilityState === "visible" && local() !== day) router.refresh(); };
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime() + 1000;
    const t = setTimeout(check, Math.min(midnight, 2 ** 31 - 1));
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => { clearTimeout(t); document.removeEventListener("visibilitychange", check); window.removeEventListener("focus", check); };
  }, [day, router]);
  const index = (weekday + preview) % scenes.length;
  const amount = (n:number|null) => hidden ? "••••" : n == null ? "Unknown" : money(n);
  return <section className={s.root} aria-label="Monthly overview" data-paused={paused}>
    <div className={s.hero}>
      <Landscape index={index}/>
      <div className={s.top}>
        <h2>{dateLabel(day,{month:"long",year:"numeric"})}</h2>
        <button type="button" aria-pressed={hidden} onClick={() => setHidden(!hidden)}>
          {hidden ? <Eye size={16}/> : <EyeOff size={16}/>} {hidden ? "Show amounts" : "Hide amounts"}
        </button>
      </div>
      <div className={s.headline}><span>Net this month</span><strong>{amount(picture.left)}</strong></div>
      <div className={s.bottom}>
        <div className={s.metrics}>
          <div><span><ArrowDownLeft size={15}/> Money in</span><strong>{amount(picture.income)}</strong></div>
          <div><span><ArrowUpRight size={15}/> Spending</span><strong>{amount(picture.spent)}</strong></div>
        </div>
        <div className={s.controls}>
          <button type="button" onClick={() => setPreview((preview+1)%scenes.length)} aria-label="Preview next scene"><Shuffle size={15}/>{scenes[index][0]}</button>
          <button type="button" className={s.motion} aria-label={paused ? "Resume motion" : "Pause motion"} onClick={() => setPaused(!paused)}>{paused ? <Play size={15}/> : <Pause size={15}/>}</button>
        </div>
      </div>
    </div>
    {hidden ? <p className={s.note} role="status">Amounts are hidden on every page of this device. Charts come back when you show amounts.</p> :
      <div className={s.panels}><Trend data={trend} day={day}/><Breakdown picture={picture}/></div>}
  </section>;
}
