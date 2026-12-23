import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import { getFirestore, collection, query, where, orderBy, onSnapshot, doc, getDoc, setDoc, addDoc, serverTimestamp, getDocs } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-functions.js";
import { firebaseConfig } from "./firebase-config.js";
const configured=firebaseConfig.apiKey&&!firebaseConfig.apiKey.startsWith("PASTE_")&&!firebaseConfig.projectId.startsWith("YOUR_");
const $=id=>document.getElementById(id),money=n=>new Intl.NumberFormat("en-PH",{style:"currency",currency:"PHP"}).format(Number(n||0));
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let db,auth,functions,unsubscribe;
function message(id,text,error=false){$(id).textContent=text;$(id).classList.toggle("error",error);}
if(!configured){message("loginMessage","Firebase is not configured. Edit firebase-config.js first.",true);}
else{
 const app=initializeApp(firebaseConfig);db=getFirestore(app);auth=getAuth(app);functions=getFunctions(app);
 onAuthStateChanged(auth,async user=>{
  if(!user){$("loginPanel").classList.remove("hidden");$("dashboard").classList.add("hidden");$("logoutButton").classList.add("hidden");if(unsubscribe)unsubscribe();return;}
  try{
   const token=await user.getIdTokenResult(true);
   if(token.claims.admin!==true){await signOut(auth);message("loginMessage","This account is not authorized as a treasurer.",true);return;}
   $("loginPanel").classList.add("hidden");$("dashboard").classList.remove("hidden");$("logoutButton").classList.remove("hidden");loadDashboard();
  }catch(e){message("loginMessage",e.message,true);}
 });
}
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await signInWithEmailAndPassword(auth,f.get("email"),f.get("password"));message("loginMessage","");}catch(err){message("loginMessage",err.message,true);}});
$("logoutButton").onclick=()=>signOut(auth);
$("refreshButton").onclick=()=>loadDashboard();
function loadDashboard(){
 if(unsubscribe)unsubscribe();
 const q=query(collection(db,"contributions"),where("status","==","pending"),orderBy("createdAt","asc"));
 unsubscribe=onSnapshot(q,snap=>renderPending(snap.docs.map(d=>({id:d.id,...d.data()}))),err=>{$("pendingList").textContent=err.message;});
 getDoc(doc(db,"settings","public")).then(s=>{const d=s.exists()?s.data():{};$("settingsForm").elements.target.value=d.target||50000;$("settingsForm").elements.paymentInstructions.value=d.paymentInstructions||"";$("adminTarget").textContent=money(d.target||50000);});
 getDocs(collection(db,"contributions")).then(s=>{const all=s.docs.map(d=>d.data()),approved=all.filter(x=>x.status==="approved"),pending=all.filter(x=>x.status==="pending");$("adminTotal").textContent=money(approved.reduce((a,x)=>a+Number(x.amount||0),0));$("pendingCount").textContent=pending.length;$("approvedCount").textContent=approved.length;});
}
function renderPending(items){
 $("pendingCount").textContent=items.length;
 if(!items.length){$("pendingList").innerHTML='<p class="muted">No pending submissions. You are all caught up.</p>';return;}
 $("pendingList").innerHTML=`<table><thead><tr><th>Name / details</th><th>Amount</th><th>Proof</th><th>Action</th></tr></thead><tbody>${items.map(x=>`<tr><td><b>${esc(x.name)}</b><br><small>${esc(x.method)} · ${esc(x.reference||"No reference")}</small></td><td>${money(x.amount)}</td><td>${x.proofUrl?`<a class="proof-link" href="${esc(x.proofUrl)}" target="_blank" rel="noopener">View proof</a>`:"No file"}</td><td><div class="row-actions"><button class="button small approve" data-action="approve" data-id="${esc(x.id)}">Approve</button><button class="button small reject" data-action="reject" data-id="${esc(x.id)}">Reject</button></div></td></tr>`).join("")}</tbody></table>`;
 $("pendingList").querySelectorAll("button[data-action]").forEach(btn=>btn.onclick=()=>reviewContribution(btn.dataset.id,btn.dataset.action));
}
async function reviewContribution(id,action){
 const label=action==="approve"?"approve":"reject";
 if(!confirm(`Are you sure you want to ${label} this contribution?`))return;
 try{const fn=httpsCallable(functions,"reviewContribution");await fn({contributionId:id,decision:action});loadDashboard();}
 catch(e){alert(`Action failed: ${e.message}`);}
}
$("settingsForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{const fn=httpsCallable(functions,"updatePublicSettings");await fn({target:Number(f.get("target")),paymentInstructions:String(f.get("paymentInstructions")||"")});message("settingsMessage","Settings saved.");loadDashboard();}catch(err){message("settingsMessage",err.message,true);}});
$("announcementForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{const fn=httpsCallable(functions,"publishAnnouncement");await fn({title:String(f.get("title")),body:String(f.get("body"))});e.currentTarget.reset();message("announcementMessage","Announcement published.");}catch(err){message("announcementMessage",err.message,true);}});
