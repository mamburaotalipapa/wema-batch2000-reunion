import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getFirestore, collection, query, where, orderBy, onSnapshot, doc, getDoc, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import { getStorage, ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-storage.js";
import { firebaseConfig } from "./firebase-config.js";

const configured = firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("PASTE_") && !firebaseConfig.projectId.startsWith("YOUR_");
const money = n => new Intl.NumberFormat("en-PH",{style:"currency",currency:"PHP"}).format(Number(n||0));
const $ = id => document.getElementById(id);
const modal = $("contributionModal");
function openModal(){modal.classList.add("show");modal.setAttribute("aria-hidden","false");}
function closeModal(){modal.classList.remove("show");modal.setAttribute("aria-hidden","true");}
$("openContribution").onclick=$("heroContribute").onclick=$("bottomContribute").onclick=openModal;
$("closeContribution").onclick=closeModal;
modal.addEventListener("click",e=>{if(e.target===modal)closeModal();});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal();});

function setMessage(message,error=false){$("formMessage").textContent=message;$("formMessage").classList.toggle("error",error);}
function renderContributors(items){
  const host=$("contributorsList");
  if(!items.length){host.innerHTML='<p class="muted">No approved contributions yet. Be the first to support the reunion!</p>';return;}
  host.innerHTML=items.map((x,i)=>`<div class="person"><span class="person-date">${String(i+1).padStart(2,"0")}</span><div class="avatar">${escapeHtml(initials(x.name))}</div><div class="person-info"><div class="person-name">${escapeHtml(x.name)}</div><div class="person-date">Verified contribution</div></div><div class="person-amount">${money(x.amount)}</div></div>`).join("");
}
function initials(name){return String(name||"WEMA").trim().split(/\s+/).slice(0,2).map(x=>x[0]||"").join("").toUpperCase();}
function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function renderFund(total,count,target){
  const pct=target>0?Math.min(100,total/target*100):0,remaining=Math.max(0,target-total);
  $("totalCollected").textContent=money(total);$("contributorCount").textContent=count;
  $("fundTarget").textContent=money(target);$("fundPercent").textContent=`${Math.round(pct)}%`;
  $("progressAmount").textContent=money(total);$("progressGoal").textContent=` / ${money(target)}`;
  $("progressBadge").textContent=`${Math.round(pct)}% of goal`;$("progressFill").style.width=`${pct}%`;
  $("raisedLabel").textContent=`${money(total)} raised`;$("remainingLabel").textContent=`${money(remaining)} to go`;
}
async function start(){
 if(!configured){$("connectionStatus").textContent="Firebase is not configured yet. Add your Firebase web app settings in firebase-config.js to activate live data.";return;}
 try{
  const app=initializeApp(firebaseConfig),db=getFirestore(app),auth=getAuth(app),storage=getStorage(app);
  await signInAnonymously(auth);
  $("connectionStatus").textContent="Live contribution system connected.";
  let target=50000;
  const settingsRef=doc(db,"settings","public");
  onSnapshot(settingsRef,s=>{const d=s.exists()?s.data():{};target=Number(d.target||50000);$("paymentInfo").textContent=d.paymentInstructions||"Please contact your treasurer for current GCash or bank payment details.";});
  const approvedQ=query(collection(db,"contributions"),where("status","==","approved"),orderBy("approvedAt","desc"));
  onSnapshot(approvedQ,snap=>{
    const items=snap.docs.map(d=>({id:d.id,...d.data()}));
    const total=items.reduce((sum,x)=>sum+Number(x.amount||0),0);
    renderFund(total,items.length,target);renderContributors(items);
  },err=>{$("connectionStatus").textContent=`Could not load approved contributions: ${err.message}`;});
  onSnapshot(query(collection(db,"announcements"),where("published","==",true),orderBy("createdAt","desc")),snap=>{
    const items=snap.docs.map(d=>d.data()).slice(0,6);
    $("announcements").innerHTML=items.length?items.map(x=>`<div class="announcement"><small>REUNION UPDATE</small><b>${escapeHtml(x.title)}</b><p>${escapeHtml(x.body)}</p></div>`).join(""):'<p class="muted">No announcements posted yet.</p>';
  });
  $("contributionForm").addEventListener("submit",async e=>{
    e.preventDefault();const form=e.currentTarget,fd=new FormData(form),button=$("submitContribution");
    const name=String(fd.get("name")||"").trim(),amount=Number(fd.get("amount")),method=String(fd.get("method")||""),reference=String(fd.get("reference")||"").trim(),proof=fd.get("proof");
    if(!name||!Number.isFinite(amount)||amount<=0||amount>1000000||!method){setMessage("Please check your details and enter a valid amount.",true);return;}
    button.disabled=true;button.textContent="Submitting…";setMessage("");
    try{
      let proofUrl="";
      if(proof && proof.size){
        if(!["image/jpeg","image/png","image/webp"].includes(proof.type)||proof.size>5*1024*1024)throw new Error("Proof must be a JPG, PNG or WebP image up to 5 MB.");
        const safeName=`${Date.now()}-${Math.random().toString(36).slice(2)}-${proof.name.replace(/[^a-zA-Z0-9._-]/g,"")}`;
        const fileRef=ref(storage,`payment-proofs/${auth.currentUser.uid}/${safeName}`);
        await uploadBytes(fileRef,proof,{contentType:proof.type});proofUrl=await getDownloadURL(fileRef);
      }
      await addDoc(collection(db,"contributions"),{name,amount,method,reference,proofUrl,status:"pending",submitterUid:auth.currentUser.uid,createdAt:serverTimestamp()});
      form.reset();setMessage("Submission received. It will appear publicly only after the treasurer verifies your payment.");button.textContent="Submitted";
    }catch(err){setMessage(err.message||"Unable to submit. Please try again.",true);button.disabled=false;button.textContent="Submit for verification";}
  });
 }catch(err){$("connectionStatus").textContent=`Firebase setup issue: ${err.message}`;}
}
start();
