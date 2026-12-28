// Основные функции приложения ForumFlow
let currentUser = null;
let currentRole = 'user';
let authMode='login';
function setAuthMode(mode){
 authMode=mode;
 document.getElementById('loginTab').classList.toggle('active',mode==='login');
 document.getElementById('registerTab').classList.toggle('active',mode==='register');
 document.getElementById('nameField').style.display=mode==='register'?'block':'none';
 document.getElementById('authTitle').textContent=mode==='login'?'С возвращением!':'Создайте аккаунт';
 document.getElementById('authSubtitle').textContent=mode==='login'?'Войдите, чтобы продолжить работу с сообществом.':'Зарегистрируйтесь, чтобы участвовать в жизни форума.';
 document.getElementById('authSubmit').textContent=mode==='login'?'Войти в аккаунт':'Создать аккаунт';
 document.getElementById('authPassword').autocomplete=mode==='login'?'current-password':'new-password';
 document.getElementById('authError').textContent='';
}
function enterApp(user){
 currentUser=user;
 const name=user.user_metadata?.name || user.email || 'Пользователь';
 document.getElementById('profileName').textContent=name;
 document.body.classList.add('authenticated');
}
async function logout(){
 await supabaseClient.auth.signOut();
 currentUser=null;
 document.body.classList.remove('authenticated');
 document.getElementById('authForm').reset();
 setAuthMode('login');
 notify('Вы вышли из аккаунта');
}
document.getElementById('authForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const error=document.getElementById('authError');
 const email=document.getElementById('authEmail').value.trim().toLowerCase();
 const password=document.getElementById('authPassword').value;
 error.textContent='';
 if(password.length<6){error.textContent='Пароль должен содержать не менее 6 символов.';return}
 const submit=document.getElementById('authSubmit');
 submit.disabled=true; submit.textContent='Подождите…';
 try{
  if(authMode==='register'){
   const name=document.getElementById('authName').value.trim();
   if(!name){error.textContent='Введите ваше имя.';return}
   const {data,error:err}=await supabaseClient.auth.signUp({
    email,password,options:{data:{name}}
   });
   if(err) throw err;
   if(data.session){
    enterApp(data.user); await loadMessages();
    notify('Аккаунт создан. Добро пожаловать!');
   }else{
    error.textContent='Аккаунт создан. Подтвердите электронную почту по ссылке из письма, затем войдите.';
   }
  }else{
   const {data,error:err}=await supabaseClient.auth.signInWithPassword({email,password});
   if(err) throw err;
   enterApp(data.user); await loadMessages();
   notify('Вы успешно вошли в систему');
  }
 }catch(err){error.textContent=err.message || 'Не удалось выполнить вход.'}
 finally{submit.disabled=false;submit.textContent=authMode==='login'?'Войти в аккаунт':'Создать аккаунт'}
});
supabaseClient.auth.onAuthStateChange((_event,session)=>{
 if(session?.user){
  enterApp(session.user);
  setTimeout(()=>loadMessages(),0);
 }else{
  currentUser=null;
  document.body.classList.remove('authenticated');
 }
});
async function restoreSession(){
 const {data:{session}}=await supabaseClient.auth.getSession();
 if(session?.user){enterApp(session.user);await loadMessages()}
}

let activeFilter='all';
function notify(text){const n=document.getElementById('notice');n.textContent=text;n.classList.add('show');setTimeout(()=>n.classList.remove('show'),2500)}
function openModal(){document.getElementById('modal').classList.add('show')}
function closeModal(){document.getElementById('modal').classList.remove('show')}
function updateCounts(){const cards=[...document.querySelectorAll('.post')];const count=s=>cards.filter(c=>c.dataset.status===s).length;document.getElementById('pendingCount').textContent=count('pending');document.getElementById('approvedCount').textContent=count('approved');document.getElementById('queueNew').textContent=count('pending')}
async function moderate(btn,status){
 if(!['admin','moderator'].includes(currentRole)){notify('Недостаточно прав для модерации');return}
 const card=btn.closest('.post'), id=card.dataset.id;
 if(!id){notify('У этой записи нет ID в базе');return}
 const {error}=await supabaseClient.from('messages').update({status}).eq('id',id);
 if(error){notify('Не удалось изменить статус: '+error.message);return}
 await loadMessages();
 notify(status==='approved'?'Сообщение одобрено и опубликовано':'Сообщение отклонено');
}
function filterPosts(){const q=document.getElementById('search').value.toLowerCase();document.querySelectorAll('.post').forEach(p=>{const ok=(activeFilter==='all'||p.dataset.status===activeFilter)&&p.innerText.toLowerCase().includes(q);p.style.display=ok?'block':'none'})}
document.querySelectorAll('.tab').forEach(t=>t.addEventListener('click',()=>{document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));t.classList.add('active');activeFilter=t.dataset.filter;filterPosts()}));
document.getElementById('search').addEventListener('input',filterPosts);
document.getElementById('newPost').addEventListener('submit',async e=>{
 e.preventDefault();
 const title=document.getElementById('topic').value.trim();
 const content=document.getElementById('body').value.trim();
 const category=document.getElementById('category').value;
 if(!title||!content)return;
 if(!currentUser){notify('Сначала войдите в аккаунт');return}
 const username=currentUser.user_metadata?.name || currentUser.email || 'Пользователь';
 const {error}=await supabaseClient.from('messages').insert({
  user_id:currentUser.id,username,title,content,category,status:'pending'
 });
 if(error){notify('Ошибка сохранения: '+error.message);return}
 e.target.reset();closeModal();await loadMessages();
 notify('Тема сохранена в базе и отправлена на проверку');
});
async function loadMessages(){
 if(!currentUser)return;
 const {data:roleRow,error:roleError}=await supabaseClient
  .from('user_roles').select('role').eq('user_id',currentUser.id).maybeSingle();
 if(roleError){notify('Не удалось получить роль пользователя: '+roleError.message);return}
 currentRole=roleRow?.role || 'user';
 document.getElementById('profileName').textContent =
  (currentUser.user_metadata?.name || currentUser.email || 'Пользователь') +
  (currentRole==='admin'?' · Администратор':currentRole==='moderator'?' · Модератор':'');
 const {data,error}=await supabaseClient.from('messages')
  .select('id,user_id,username,title,content,category,status,created_at')
  .order('created_at',{ascending:false});
 if(error){notify('Ошибка загрузки сообщений: '+error.message);return}
 const posts=document.getElementById('posts');
 posts.innerHTML='';
 (data||[]).forEach(message=>{
  const card=document.createElement('article');
  card.className='post';card.dataset.id=message.id;card.dataset.status=message.status;
  const top=document.createElement('div');top.className='post-top';
  const author=document.createElement('div');author.className='author';
  const avatar=document.createElement('div');avatar.className='avatar';
  avatar.textContent=(message.username||'П').trim().slice(0,2).toUpperCase();
  const who=document.createElement('div');const strong=document.createElement('strong');
  strong.textContent=message.username||'Пользователь';
  const meta=document.createElement('div');meta.className='meta';
  meta.textContent=new Date(message.created_at).toLocaleString('ru-RU');
  who.append(strong,meta);author.append(avatar,who);
  const tag=document.createElement('span');tag.className='tag';
  const labels={pending:'На модерации',approved:'Опубликовано',rejected:'Отклонено',manual_review:'На ручной проверке'};
  tag.textContent=labels[message.status]||message.status;
  top.append(author,tag);
  const h=document.createElement('h3');h.textContent=message.title;
  const p=document.createElement('p');p.textContent=message.content;
  const foot=document.createElement('div');foot.className='post-foot';
  const category=document.createElement('span');category.textContent='▣ '+(message.category||'Обсуждения');
  foot.append(category);
  if(message.status==='pending' && ['moderator','admin'].includes(currentRole)){
   const actions=document.createElement('div');actions.className='mod-actions';
   const approve=document.createElement('button');approve.className='small approve';approve.textContent='✓ Одобрить';
   approve.onclick=()=>moderate(approve,'approved');
   const reject=document.createElement('button');reject.className='small reject';reject.textContent='✕ Отклонить';
   reject.onclick=()=>moderate(reject,'rejected');
   actions.append(approve,reject);foot.append(actions);
  }
  card.append(top,h,p,foot);posts.append(card);
 });
 updateCounts();filterPosts();
}
document.getElementById('modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal()});
restoreSession();
