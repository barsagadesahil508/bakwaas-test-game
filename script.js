const api = (p, o={}) => fetch(p, { headers:{"Content-Type":"application/json"}, ...o }).then(r=>r.json());
const $ = (s)=>document.querySelector(s);
let token = localStorage.getItem("token") || "";

async function init(){
  setTimeout(()=>$("#loader").classList.add("hidden"), 500);
  const config = await api('/api/config');
  $('#entryFee').textContent = `₹${config.entryFee}`;
  $('#dailyQuestion').textContent = config.dailyQuestion;
  $('#contestStatus').textContent = config.contestEnabled ? 'Open' : 'Closed';
  $('#slotsLeft').textContent = config.slotsLeft;
  startCountdown(new Date(config.contestEnd));
  renderWinners();
  startPopups();
  hydrateDashboard();
}

function startCountdown(end){ setInterval(()=>{const d=end-new Date(); if(d<=0) return $('#countdown').textContent='00:00:00'; const h=Math.floor(d/36e5),m=Math.floor(d%36e5/6e4),s=Math.floor(d%6e4/1000); $('#countdown').textContent=[h,m,s].map(v=>String(v).padStart(2,'0')).join(':');},1000)}

async function renderWinners(){ const r = await api('/api/winners'); $('#winnersList').innerHTML = r.winners.map(w=>`<div class='winner'><img src='${w.photo}' alt='${w.name}'><h4>${w.name}</h4><p>₹${w.amount}</p></div>`).join('') || '<p>No winners yet.</p>'; }

$('#signupForm').onsubmit = async (e)=>{e.preventDefault(); const fd = Object.fromEntries(new FormData(e.target)); const r = await api('/api/signup',{method:'POST',body:JSON.stringify(fd)}); alert(r.message || r.error);};
$('#loginForm').onsubmit = async (e)=>{e.preventDefault(); const fd = Object.fromEntries(new FormData(e.target)); const r = await api('/api/login',{method:'POST',body:JSON.stringify(fd)}); if(r.token){token=r.token;localStorage.setItem('token',token);alert('Login successful');hydrateDashboard();}else alert(r.error);};

$('#joinNowBtn').onclick=()=>document.getElementById('auth').scrollIntoView({behavior:'smooth'});
$('#joinContestBtn').onclick=async ()=>{const r=await api('/api/join',{method:'POST',body:JSON.stringify({token})}); alert(r.message||r.error); hydrateDashboard();};

$('#predictionForm').onsubmit = async (e)=>{
  e.preventDefault();
  const fd = new FormData(e.target); fd.append('token', token);
  const res = await fetch('/api/submit', {method:'POST', body: fd});
  const r = await res.json(); alert(r.message||r.error); hydrateDashboard();
};

async function hydrateDashboard(){ if(!token) return; const r = await api('/api/me',{method:'POST',body:JSON.stringify({token})}); if(r.user){$('#dashboard').classList.remove('hidden'); $('#welcomeText').textContent = `Welcome ${r.user.mobile}`; $('#paymentStatus').textContent=r.user.paymentStatus||'Pending'; if(r.user.isAdmin) $('#admin-panel').classList.remove('hidden');}}

$('#adminConfigForm').onsubmit = async (e)=>{e.preventDefault();const fd=Object.fromEntries(new FormData(e.target));fd.contestEnabled=!!e.target.contestEnabled.checked;const r=await api('/api/admin/config',{method:'POST',body:JSON.stringify({token,...fd})});alert(r.message||r.error);init();};
$('#adminWinnersForm').onsubmit = async (e)=>{e.preventDefault();const fd=Object.fromEntries(new FormData(e.target));const r=await api('/api/admin/winners',{method:'POST',body:JSON.stringify({token,...fd})});alert(r.message||r.error);renderWinners();};
$('#loadUsersBtn').onclick = async ()=>{const r=await api('/api/admin/users',{method:'POST',body:JSON.stringify({token})}); $('#usersDump').textContent = JSON.stringify(r, null, 2);};

function startPopups(){const names=['Rohit','Aman','Sneha','Priya','Arjun']; setInterval(()=>{const p=$('#joinPopup');p.textContent=`${names[Math.floor(Math.random()*names.length)]} just joined`;p.classList.remove('hidden');setTimeout(()=>p.classList.add('hidden'),2200);},7000)}

init();
