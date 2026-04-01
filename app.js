const baseUrl = 'https://localhost:7024';

function $(id){return document.getElementById(id)}
function showMessage(msg, isError=false){const m=$('messages');m.textContent=msg; m.style.color=isError?'#e74c3c':'#2b7cff'; setTimeout(()=>{m.textContent=''},5000)}

function getAuth(){try{return JSON.parse(localStorage.getItem('auth'))}catch(e){return null}}
function setAuth(obj){localStorage.setItem('auth', JSON.stringify(obj))}
function clearAuth(){localStorage.removeItem('auth')}

async function api(path, opts={}){
  opts.headers = opts.headers || {};
  const auth = getAuth();
  if(auth && auth.token) opts.headers['Authorization'] = 'Bearer '+auth.token;
  opts.headers['Content-Type'] = opts.headers['Content-Type'] || 'application/json';
  if(opts.body && typeof opts.body !== 'string') opts.body = JSON.stringify(opts.body);
  const res = await fetch(baseUrl+path, opts);
  if(res.status===204) return null;
  const data = await res.json();
  if(!res.ok) throw new Error(data?.message || 'API error');
  return data;
}

async function register(){
  const fullName=$('reg-fullName').value; const email=$('reg-email').value; const password=$('reg-password').value;
  try{
    const data = await api('/api/Auth/register',{method:'POST', body:{fullName,email,password}});
    setAuth({customerId:data.customerId, fullName:data.fullName, email:data.email, token:data.token});
    showLoggedIn(); showMessage('Registered and logged in')
  }catch(e){showMessage(e.message,true)}
}

async function login(){
  const email=$('login-email').value; const password=$('login-password').value;
  try{
    const data = await api('/api/Auth/login',{method:'POST', body:{email,password}});
    setAuth({customerId:data.customerId, fullName:data.fullName, email:data.email, token:data.token});
    showLoggedIn(); showMessage('Logged in')
  }catch(e){showMessage(e.message,true)}
}

function logout(){clearAuth(); showLoggedOut(); showMessage('Logged out')}

function showLoggedIn(){
  const auth = getAuth();
  if(!auth) return showLoggedOut();
  $('auth-forms').classList.add('hidden');
  $('auth-info').classList.remove('hidden');
  $('welcome').textContent = `Hello, ${auth.fullName} (${auth.email})`;
  $('controls').classList.remove('hidden');
  loadAllOrders(); loadMyOrders(); renderBanInfo();
}
function showLoggedOut(){
  $('auth-forms').classList.remove('hidden');
  $('auth-info').classList.add('hidden');
  $('controls').classList.add('hidden');
  $('create-order').classList.add('hidden');
  $('orders-list').classList.add('hidden');
  $('my-orders-list').classList.add('hidden');
}

function getDeletionState(customerId){
  const key = `deletion_state_${customerId}`;
  try{return JSON.parse(localStorage.getItem(key)) || {deletions:[], banUntil:null}}catch(e){return {deletions:[], banUntil:null}}
}
function setDeletionState(customerId, state){localStorage.setItem(`deletion_state_${customerId}`, JSON.stringify(state))}

function recordDeletion(order){
  const auth=getAuth(); if(!auth) return;
  const state = getDeletionState(auth.customerId);
  const created = new Date(order.createdAt);
  const now = new Date();
  // only count if created on same day as deletion
  if(created.toDateString() === now.toDateString()){
    state.deletions.push({orderId: order.id, createdAt: order.createdAt, deletedAt: now.toISOString()});
  }
  // if 3 or more deletions on same day create ban for 6 hours
  const todays = state.deletions.filter(d => new Date(d.createdAt).toDateString() === now.toDateString()).length;
  if(todays >= 3){ state.banUntil = new Date(now.getTime() + 6*60*60*1000).toISOString(); }
  setDeletionState(auth.customerId, state);
}

function getBanRemainingMs(){
  const auth = getAuth(); if(!auth) return 0;
  const state = getDeletionState(auth.customerId);
  if(!state.banUntil) return 0;
  const diff = new Date(state.banUntil) - new Date();
  return diff>0?diff:0;
}

function renderBanInfo(){
  const ms = getBanRemainingMs(); const el=$('ban-info');
  if(ms>0){
    const hrs = Math.floor(ms/3600000); const mins = Math.floor((ms%3600000)/60000);
    el.textContent = `BANNED: cannot create orders for ${hrs}h ${mins}m`;
  } else el.textContent = '';
}

async function createOrder(){
  const auth=getAuth(); if(!auth) return showMessage('Login required',true);
  if(getBanRemainingMs()>0) return showMessage('You are temporarily banned from creating orders', true);
  const description = $('order-desc').value; const totalAmount = Number($('order-amount').value);
  if(!description || !totalAmount) return showMessage('Description and amount required', true);
  try{
    const data = await api('/api/Orders',{method:'POST', body:{description, totalAmount}});
    showMessage('Order created'); loadAllOrders(); loadMyOrders();
  }catch(e){showMessage(e.message,true)}
}

function renderOrders(container, orders, my=false){
  container.innerHTML = '';
  if(!orders || orders.length===0){ container.textContent = 'No orders.'; return }
  orders.forEach(o=>{
    const div = document.createElement('div'); div.className='order';
    const left = document.createElement('div'); left.className='meta';
    left.innerHTML = `<div><strong>${o.description}</strong> — $${o.totalAmount}</div><div>By: ${o.customerName || o.customerId} • ${new Date(o.createdAt).toLocaleString()}</div>`;
    div.appendChild(left);
    const right = document.createElement('div');
    if(my){
      const del = document.createElement('button'); del.textContent='Delete'; del.className='danger';
      del.addEventListener('click', async ()=>{
        if(!confirm('Delete this order?')) return;
        try{
          await api(`/api/Orders/${o.id}`,{method:'DELETE'});
          recordDeletion(o); renderBanInfo(); showMessage('Order deleted'); loadAllOrders(); loadMyOrders();
        }catch(e){showMessage(e.message,true)}
      });
      right.appendChild(del);
    }
    div.appendChild(right);
    container.appendChild(div);
  })
}

async function loadAllOrders(){
  try{
    const list = await api('/api/Orders',{method:'GET'});
    renderOrders($('all-orders'), list, false);
    $('orders-list').classList.remove('hidden');
  }catch(e){showMessage(e.message,true)}
}

async function loadMyOrders(){
  try{
    const list = await api('/api/Orders/my-orders',{method:'GET'});
    renderOrders($('my-orders'), list, true);
    $('my-orders-list').classList.remove('hidden');
  }catch(e){showMessage(e.message,true)}
}

// UI wiring
document.addEventListener('DOMContentLoaded', ()=>{
  $('btn-register').addEventListener('click', register);
  $('btn-login').addEventListener('click', login);
  $('btn-logout').addEventListener('click', logout);
  $('show-create').addEventListener('click', ()=>{
    $('create-order').classList.toggle('hidden'); $('orders-list').classList.add('hidden'); $('my-orders-list').classList.add('hidden');
  });
  $('show-all').addEventListener('click', ()=>{ loadAllOrders(); $('orders-list').classList.remove('hidden'); $('create-order').classList.add('hidden'); $('my-orders-list').classList.add('hidden'); });
  $('show-my').addEventListener('click', ()=>{ loadMyOrders(); $('my-orders-list').classList.remove('hidden'); $('create-order').classList.add('hidden'); $('orders-list').classList.add('hidden'); });
  $('btn-create-order').addEventListener('click', createOrder);

  // initialize UI
  if(getAuth()) showLoggedIn(); else showLoggedOut();
  // refresh ban info periodically
  setInterval(renderBanInfo, 60*1000);
});
