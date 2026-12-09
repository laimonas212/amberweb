import { useState } from "react";
import {
  Activity, ArrowDownLeft, ArrowUpRight, Bell, BriefcaseBusiness, CalendarDays,
  Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, Command,
  Download, FileCheck2, FilePlus2, FileText, Filter, LayoutDashboard, LogOut,
  MoreHorizontal, Plus, Search, Settings2, ShieldCheck, Sparkles, Users,
  Wallet, X, Menu, Building2, TrendingUp, ReceiptText
} from "lucide-react";

type Section = "overview" | "invoices" | "clients" | "services" | "contracts" | "settings";
const nav = [
  { id: "overview" as Section, label: "Apžvalga", icon: LayoutDashboard },
  { id: "invoices" as Section, label: "Sąskaitos", icon: ReceiptText, count: "12" },
  { id: "clients" as Section, label: "Klientai", icon: Users },
  { id: "services" as Section, label: "Paslaugos", icon: BriefcaseBusiness },
  { id: "contracts" as Section, label: "Sutartys", icon: FileCheck2 },
];
const invoices = [
  { no: "LS-2026-014", client: "UAB „Baltas namas“", date: "2026-12-08", due: "2026-12-22", amount: "1 450,00 €", status: "Apmokėta", tone: "green", initials: "BN" },
  { no: "JS-2026-009", client: "MB „Miesto sodai“", date: "2026-12-06", due: "2026-12-20", amount: "680,00 €", status: "Laukiama", tone: "amber", initials: "MS" },
  { no: "LS-2026-013", client: "UAB „Nord projektai“", date: "2026-12-04", due: "2026-12-18", amount: "2 100,00 €", status: "Apmokėta", tone: "green", initials: "NP" },
  { no: "JS-2026-008", client: "IĮ „Forma“", date: "2026-12-02", due: "2026-12-16", amount: "320,00 €", status: "Vėluoja", tone: "red", initials: "FO" },
  { no: "LS-2026-012", client: "UAB „Erdvės“", date: "2026-11-28", due: "2026-12-12", amount: "890,00 €", status: "Laukiama", tone: "amber", initials: "ER" },
];
const activity = [
  { icon: Check, color: "mint", title: "Sąskaita apmokėta", detail: "UAB „Baltas namas“ · LS-2026-014", time: "Prieš 2 val." },
  { icon: FilePlus2, color: "blue", title: "Sukurta nauja sąskaita", detail: "MB „Miesto sodai“ · JS-2026-009", time: "Vakar, 15:42" },
  { icon: FileCheck2, color: "purple", title: "Atnaujinta sutartis", detail: "UAB „Nord projektai“", time: "Vakar, 11:20" },
];
function App() {
  const [section, setSection] = useState<Section>("overview");
  const [mobileNav, setMobileNav] = useState(false);
  const [search, setSearch] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [newType, setNewType] = useState("Sąskaita");
  const [period, setPeriod] = useState("Šis mėnuo");
  const [toast, setToast] = useState("");
  const [filter, setFilter] = useState("Visos");
  const title = nav.find(n => n.id === section)?.label ?? "Nustatymai";
  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(""), 2600); };
  const filteredInvoices = invoices.filter(i => (filter === "Visos" || i.status === filter) && (i.client.toLowerCase().includes(search.toLowerCase()) || i.no.toLowerCase().includes(search.toLowerCase())));
  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
      <div className="brand"><div className="brand-mark">a<span>.</span></div><div><b>amber<span>business</span></b><small>VERSLO VALDYMAS</small></div><button className="mobile-close icon-btn" onClick={() => setMobileNav(false)}><X size={18}/></button></div>
      <div className="workspace"><div className="workspace-avatar">A</div><div><b>Amber Web</b><small>Darbo erdvė</small></div><ChevronDown size={15}/></div>
      <div className="nav-label">MENIU</div>
      <nav>{nav.map(item => <button key={item.id} className={`nav-item ${section === item.id ? "active" : ""}`} onClick={() => {setSection(item.id);setMobileNav(false);}}><item.icon size={18}/><span>{item.label}</span>{item.count && <em>{item.count}</em>}</button>)}</nav>
      <div className="nav-label settings-label">PASKYRA</div>
      <button className={`nav-item ${section === "settings" ? "active" : ""}`} onClick={() => setSection("settings")}><Settings2 size={18}/><span>Nustatymai</span></button>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><CircleHelp size={17}/></div><b>Reikia pagalbos?</b><p>Peržiūrėk trumpą naudojimo gidą.</p><button onClick={() => notify("Naudojimo gidas bus paruoštas vėliau.")}>Atidaryti gidą <ArrowUpRight size={13}/></button></div><div className="profile"><div className="profile-avatar">LS</div><div><b>Laimonas</b><small>Administratorius</small></div><button className="icon-btn" onClick={() => notify("Atsijungimas bus prijungtas su autentifikacija.")}><LogOut size={16}/></button></div></div>
    </aside>
    {mobileNav && <button className="mobile-scrim" aria-label="Uždaryti meniu" onClick={() => setMobileNav(false)}/>}
    <main className="main">
      <header className="topbar"><div className="top-left"><button className="mobile-menu icon-btn" onClick={() => setMobileNav(true)}><Menu size={20}/></button><div className="breadcrumbs">Amber Business <span>/</span> <b>{title}</b></div></div><div className="top-actions"><div className="searchbox"><Search size={16}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Ieškoti..." /><kbd>⌘ K</kbd></div><button className="icon-btn notification" onClick={() => notify("Naujų pranešimų nėra.")}><Bell size={18}/><i/></button><div className="top-avatar">LS</div></div></header>
      <div className="content">
        <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> DARBO ERDVĖ</div><h1>{section === "overview" ? "Labas, Laimonai" : title}<span>{section === "overview" ? " 👋" : ""}</span></h1><p>{section === "overview" ? "Štai kas vyksta tavo versle šiandien." : section === "invoices" ? "Visos tavo išrašytos ir paruoštos sąskaitos vienoje vietoje." : `Tvarkyk ${title.toLowerCase()} vienoje vietoje.`}</p></div><button className="primary-btn" onClick={() => {setNewType(section === "contracts" ? "Sutartis" : section === "clients" ? "Klientas" : "Sąskaita");setShowNew(true);}}><Plus size={17}/> Naujas dokumentas</button></div>
        {section === "overview" && <>
          <div className="stats-grid">
            <Stat icon={Wallet} label="Pajamos šį mėnesį" value="4 820,00 €" change="+12,8%" note="lyginant su praeitu mėn." tone="mint" />
            <Stat icon={Clock3} label="Laukiama apmokėjimo" value="2 140,00 €" change="5 sąskaitos" note="dar neapmokėtos" tone="amber" />
            <Stat icon={FileText} label="Išrašytos sąskaitos" value="14" change="+3" note="šį mėnesį" tone="blue" />
            <Stat icon={Users} label="Aktyvūs klientai" value="28" change="+2" note="nauji šį mėnesį" tone="purple" />
          </div>
          <div className="dashboard-grid"><section className="panel revenue-panel"><div className="panel-heading"><div><h2>Pajamų apžvalga</h2><p>Įplaukos pagal mėnesius</p></div><select value={period} onChange={e => setPeriod(e.target.value)}><option>Šis mėnuo</option><option>Šie metai</option><option>Praėję metai</option></select></div><div className="chart-total"><strong>4 820,00 €</strong><span><TrendingUp size={14}/> 12,8%</span></div><div className="chart"><div className="chart-y"><span>5 000 €</span><span>3 750 €</span><span>2 500 €</span><span>1 250 €</span><span>0 €</span></div><div className="chart-plot"><div className="chart-gridlines"><i/><i/><i/><i/><i/></div><svg viewBox="0 0 640 190" preserveAspectRatio="none" role="img" aria-label="Pajamų grafikas"><defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#b6a0ff" stopOpacity=".25"/><stop offset="100%" stopColor="#b6a0ff" stopOpacity="0"/></linearGradient></defs><path d="M0 151 C35 143 44 128 78 132 S125 114 155 119 S205 94 235 108 S285 81 315 88 S360 57 395 72 S440 46 475 57 S520 28 555 43 S605 14 640 20 L640 190 L0 190Z" fill="url(#area)"/><path d="M0 151 C35 143 44 128 78 132 S125 114 155 119 S205 94 235 108 S285 81 315 88 S360 57 395 72 S440 46 475 57 S520 28 555 43 S605 14 640 20" fill="none" stroke="#a78bfa" strokeWidth="2.5" vectorEffect="non-scaling-stroke"/></svg><div className="chart-x"><span>01 Gru</span><span>05 Gru</span><span>10 Gru</span><span>15 Gru</span><span>20 Gru</span><span>25 Gru</span><span>31 Gru</span></div></div></div><div className="chart-foot"><span><i className="legend-dot"/> Gautos pajamos</span><span>Duomenys – demonstraciniai</span></div></section>
          <section className="panel activity-panel"><div className="panel-heading"><div><h2>Naujausia veikla</h2><p>Paskutiniai pakeitimai</p></div><button className="text-btn" onClick={() => notify("Veiklos istorija bus prijungta prie duomenų bazės.")}>Visa istorija <ArrowUpRight size={14}/></button></div><div className="activity-list">{activity.map((a,i)=><div className="activity-row" key={i}><div className={`activity-icon ${a.color}`}><a.icon size={16}/></div><div className="activity-copy"><b>{a.title}</b><span>{a.detail}</span></div><time>{a.time}</time></div>)}</div><div className="activity-note"><Activity size={15}/> Veiklos istorija bus saugoma automatiškai.</div></section></div>
          <section className="panel invoices-panel"><div className="panel-heading"><div><h2>Naujausios sąskaitos</h2><p>Paskutiniai dokumentai tavo darbo erdvėje</p></div><button className="text-btn" onClick={() => setSection("invoices")}>Visos sąskaitos <ArrowUpRight size={14}/></button></div><InvoiceTable rows={invoices.slice(0,4)} onSelect={() => notify("Sąskaitos peržiūra bus prijungta.")}/></section>
        </>}
        {section === "invoices" && <section className="panel invoices-panel full-panel"><div className="table-toolbar"><div className="filter-tabs">{["Visos","Apmokėta","Laukiama","Vėluoja"].map(x=><button key={x} className={filter===x?"selected":""} onClick={()=>setFilter(x)}>{x}</button>)}</div><button className="secondary-btn" onClick={() => notify("Filtrai bus išplėsti.")}><Filter size={15}/> Filtruoti</button></div><InvoiceTable rows={filteredInvoices} onSelect={() => notify("Sąskaitos peržiūra bus prijungta.")}/></section>}
        {section !== "overview" && section !== "invoices" && <section className="panel empty-panel"><div className="empty-icon">{section==="clients"?<Users/>:section==="services"?<BriefcaseBusiness/>:section==="contracts"?<FileCheck2/>:<Settings2/>}</div><h2>{section==="clients"?"Klientų valdymas":section==="services"?"Paslaugų katalogas":section==="contracts"?"Sutarčių šablonai":"Darbo erdvės nustatymai"}</h2><p>{section==="clients"?"Čia matysi klientų kontaktus, įmonės duomenis ir susietus dokumentus.":section==="services"?"Susikurk paslaugas ir naudok jas sąskaitų eilutėse.":section==="contracts"?"Kurk šablonus su dinaminiais laukais ir redaguok sutartis prieš pasirašymą.":"Valdyk paslaugų teikėjus, logotipus, numeraciją ir paskyros nustatymus."}</p><button className="primary-btn" onClick={() => notify("Šis modulis bus įgyvendintas kitame etape.")}><Sparkles size={16}/> Pradėti kurti</button></section>}
        <footer className="footer"><span>© 2026 Amber Business</span><span><ShieldCheck size={13}/> Tavo verslo dokumentai vienoje vietoje</span><span>v0.1 · Preview</span></footer>
      </div>
    </main>
    {showNew && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowNew(false)}}><div className="modal"><div className="modal-head"><div><span className="eyebrow">NAUJAS ĮRAŠAS</span><h2>Kurti dokumentą</h2></div><button className="icon-btn" onClick={()=>setShowNew(false)}><X size={19}/></button></div><div className="type-choices">{["Sąskaita","Sutartis","Klientas"].map(x=><button key={x} className={newType===x?"chosen":""} onClick={()=>setNewType(x)}>{x==="Sąskaita"?<ReceiptText/>:x==="Sutartis"?<FileCheck2/>:<Users/>}<b>{x}</b><span>{newType===x&&<Check size={15}/>}</span></button>)}</div><p className="modal-hint">Pasirinktas tipas: <b>{newType}</b>. Dokumento kūrimo forma bus prijungta prie saugaus duomenų sluoksnio.</p><div className="modal-actions"><button className="secondary-btn" onClick={()=>setShowNew(false)}>Atšaukti</button><button className="primary-btn" onClick={()=>{setShowNew(false);notify(`${newType}: kūrimo forma bus aktyvuota prijungus backendą.`);}}>Tęsti <ArrowUpRight size={15}/></button></div></div></div>}
    {toast && <div className="toast"><Check size={16}/>{toast}</div>}
  </div>;
}
function Stat({icon:Icon,label,value,change,note,tone}:{icon:any;label:string;value:string;change:string;note:string;tone:string}) {return <div className="stat-card"><div className="stat-top"><div className={`stat-icon ${tone}`}><Icon size={18}/></div><button className="icon-btn"><MoreHorizontal size={18}/></button></div><span className="stat-label">{label}</span><div className="stat-value">{value}</div><div className="stat-foot"><b className={tone}>{change}</b><span>{note}</span></div></div>}
function InvoiceTable({rows,onSelect}:{rows:typeof invoices;onSelect:()=>void}) {return <div className="table-wrap"><table><thead><tr><th>SĄSKAITA</th><th>KLIENTAS</th><th>IŠRAŠYTA</th><th>SUMA</th><th>BŪSENA</th><th/></tr></thead><tbody>{rows.map((r)=><tr key={r.no} onClick={onSelect}><td><b className="invoice-no">{r.no}</b></td><td><div className="client-cell"><span className="client-avatar">{r.initials}</span>{r.client}</div></td><td>{r.date}</td><td className="amount">{r.amount}</td><td><span className={`status ${r.tone}`}><i/>{r.status}</span></td><td><button className="icon-btn"><MoreHorizontal size={17}/></button></td></tr>)}</tbody></table>{rows.length===0&&<div className="no-results">Pagal šiuos kriterijus sąskaitų nerasta.</div>}</div>}
export default App;