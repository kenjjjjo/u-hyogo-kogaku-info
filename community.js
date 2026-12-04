"use strict";
const data = {
  exam:["過去問ライブラリ","科目・年度で過去問や出題傾向を探す。公開許可のある資料や、自分で整理した学習メモを次の人に残そう。","過去問","科目名","コース・学年など（任意）","学習メモ・出題傾向"],
  review:["授業口コミ","授業を受けた人の感想や、評価方法・課題量などの体験談を共有しよう。","口コミ","科目名","受講年度・学期（任意）","授業の感想・課題量・評価方法"],
  job:["バイト情報","書写・姫路周辺の求人を、募集元の公式ページと一緒に共有しよう。募集終了や条件変更は必ず募集元で確認。","バイト情報","募集名・勤務先","エリア・時給の目安（任意）","仕事内容・勤務条件・確認日"],
  transit:["通学メモ","乗り場や乗り継ぎのコツを共有しよう。出発時刻・運行情報は公式時刻表で確認。","通学メモ","ルート・バス停・駅名","確認日（任意）","乗り場や乗り継ぎの補足"],
  campus:["学生掲示板","サークルや学内イベント、キャンパス生活の情報を共有しよう。","掲示板","件名","カテゴリ・開催日など（任意）","伝えたいこと"]
};
const by = (id)=>document.getElementById(id);
const p = new URLSearchParams(location.search);
const kind = Object.hasOwn(data,p.get("kind")) ? p.get("kind") : "exam";
const [heading,description,short,titleLabel,detailLabel,bodyLabel] = data[kind];
const form = by("new-form"), search = by("search-form");
const eventDate = kind === "campus" && /^20\d{2}-\d{2}-\d{2}$/.test(p.get("date") || "") ? p.get("date") : "";
const eventField = form.elements.namedItem("event_date");
eventField.disabled = kind !== "campus";
by("event-field").hidden = eventField.disabled;
if (eventDate) {
  by("event-filter").hidden = false;
  by("event-filter-label").textContent = eventDate+" の活動・イベントを表示中。";
}
const year = new Date().getFullYear();
let page = 0, adminPage = 0, version = 0, adminVersion = 0;
by("hero-title").textContent=heading; document.title=heading+" | u-hyogo-kogaku.info";
by("hero-description").textContent=description;
const activeNav = p.get("post")==="1" && kind==="review" ? "compose" : kind==="campus" ? (p.get("section")==="clubs" ? "campus" : "bbs") : kind;
for (const a of document.querySelectorAll("[data-nav]")) if(a.dataset.nav===activeNav) {a.classList.add("active");a.setAttribute("aria-current","page");}
by("new-post").textContent="＋ "+short+"を投稿";
by("form-heading").textContent=short+"を投稿";
by("title-label").textContent=titleLabel;
by("detail-label").textContent=detailLabel;
by("body-label").textContent=bodyLabel;
by("exam-fields").hidden=kind!=="exam";
by("attachment-field").hidden=kind!=="exam";
by("filter-year").hidden=kind!=="exam";
for(const name of ["year","exam_type","file"]) form.elements.namedItem(name).disabled=kind!=="exam";
form.elements.year.required=form.elements.exam_type.required=kind==="exam";
form.elements.year.max=year; search.elements.year.max=year;
form.elements.kind.value=kind;
form.elements.url.required=kind==="job";
if(kind==="job") by("url-label").textContent="募集元の公式URL（必須・HTTPS）";
search.elements.q.value=p.get("q")||"";
for(const a of by("kinds").querySelectorAll("a")) if(a.dataset.kind===kind) a.setAttribute("aria-current","page");
function showForm(open){by("compose").hidden=!open;by("new-post").setAttribute("aria-expanded",String(open));if(open) by("post-title").focus();else by("new-post").focus()}
by("new-post").onclick=()=>showForm(by("compose").hidden);
by("cancel-post").onclick=()=>showForm(false);
if(p.get("post")==="1") showForm(true);
function el(tag, text, cls){const a=document.createElement(tag);if(text)a.textContent=text;if(cls)a.className=cls;return a}
async function api(route, options={}){
  const res=await fetch("/api/community/"+route,{cache:"no-store",...options});
  let payload;try{payload=await res.json()}catch{throw Error("投稿サービスに接続できません。")}
  if(!res.ok) throw Error(payload.error||"読み込みに失敗しました。");
  return payload;
}
const date = new Intl.DateTimeFormat("ja-JP",{dateStyle:"medium",timeZone:"Asia/Tokyo"});
const adminHeaders=()=>({authorization:"Bearer "+by("admin-key").value.trim()});
function makePost(post, admin=false){
  const box=el("article",null,"post box community-panel");
  box.append(el("p",[post.reported?"通報あり":null,data[post.kind][2],post.year?post.year+"年度":null,post.exam_type,post.event_date?"活動日："+post.event_date:null,date.format(new Date(post.created))].filter(Boolean).join(" · "),"meta"),el("h3",post.title));
  if(post.detail) box.append(el("p",post.detail,"meta"));
  box.append(el("p",post.body,"post-body"));
  const actions=el("div",null,"actions");
  if(post.url && new URL(post.url).protocol==="https:"){
    const a=el("a","掲載元・参考リンク ↗","btn btn-secondary");a.href=post.url;a.target="_blank";a.rel="noopener noreferrer";actions.append(a);
  }
  if(post.file_type){
    const file=el(admin?"button":"a","添付資料をダウンロード","btn btn-secondary");
    if(admin){file.type="button";file.onclick=async()=>{
      try{const res=await fetch("/api/community/admin/file/"+post.id,{headers:adminHeaders()});if(!res.ok)throw Error();
      const object=URL.createObjectURL(await res.blob());const link=el("a");link.href=object;
      link.download="campus-"+post.id.slice(0,8)+"."+({"application/pdf":"pdf","image/jpeg":"jpg","image/png":"png"}[post.file_type]||"bin");
      link.click();setTimeout(()=>URL.revokeObjectURL(object),10000)}catch{by("admin-status").textContent="添付を取得できませんでした。"}
    };}else file.href="/api/community/file/"+post.id;
    actions.append(file);
  }
  if(!admin){
    const report=el("button","通報","btn btn-secondary");report.type="button";
    report.onclick=async()=>{if(!confirm("著作権・個人情報などの問題として管理者に知らせますか？"))return;report.disabled=true;
      try{await api("report/"+post.id,{method:"POST"});report.textContent="通報済み"}catch(e){report.textContent=e.message;report.disabled=false}};
    actions.append(report);
  }else{
    for(const [action,label] of (post.status==="pending"?[["publish","公開"],["delete","削除"]]:[["delete","非公開にして削除"]])){
      const button=el("button",label,"btn btn-secondary");button.type="button";
      button.onclick=async()=>{if(!confirm(label+"しますか？"))return;button.disabled=true;
        try{await api("admin/"+action+"/"+post.id,{method:"POST",headers:adminHeaders()});adminPage=0;await loadAdmin()}
        catch(e){by("admin-status").textContent=e.message;button.disabled=false}};
      actions.append(button);
    }
  }
  box.append(actions);return box;
}
async function load(reset=false){
  if(reset){page=0;by("posts").replaceChildren()}
  const request=++version,payload=new URLSearchParams({kind,page:String(page),q:search.elements.q.value,year:kind==="exam"?search.elements.year.value:""});
  if(eventDate) payload.set("date",eventDate);
  by("list-status").textContent="読み込み中…";by("next").hidden=true;
  try{const r=await api("posts?"+payload);if(request!==version)return;
    for(const row of r.posts) by("posts").append(makePost(row));
    by("list-status").textContent=by("posts").children.length?"":(payload.get("q")||payload.get("year")||eventDate?"該当する投稿はありません。":"公開された投稿はまだありません。最初の投稿をお待ちしています。");
    by("next").hidden=!r.next;
  }catch(e){if(request===version)by("list-status").textContent=e.message}
}
search.onsubmit=(e)=>{e.preventDefault();load(true)};
by("next").onclick=()=>{page++;load()};
form.onsubmit=async(e)=>{
  e.preventDefault();const button=e.submitter;button.disabled=true;form.setAttribute("aria-busy","true");by("form-status").textContent="送信中…";
  try{await api("posts",{method:"POST",body:new FormData(form)});form.reset();form.elements.kind.value=kind;
    by("form-status").textContent="投稿を受け付けました。管理者の確認後に公開されます。";
  }catch(e){by("form-status").textContent=e.message}
  finally{button.disabled=false;form.removeAttribute("aria-busy")}
};
async function loadAdmin(){
  const request=++adminVersion;
  by("admin-next").hidden=true;by("admin-posts").replaceChildren();by("admin-status").textContent="読み込み中…";
  try{const r=await api("admin/posts?"+new URLSearchParams({state:by("admin-state").value,page:adminPage}),{headers:adminHeaders()});if(request!==adminVersion)return;by("admin-status").textContent=r.posts.length?"":"対象の投稿はありません。";by("admin-posts").append(...r.posts.map(x=>makePost(x,true)));by("admin-next").hidden=!r.next}
  catch(e){if(request===adminVersion)by("admin-status").textContent=e.message}
}
if(p.get("manage")==="1"){
  by("manage").hidden=false;by("new-post").hidden=true;by("compose").hidden=true;document.querySelector("section[aria-labelledby=list-title]").hidden=true;
  by("admin-form").onsubmit=e=>{e.preventDefault();adminPage=0;loadAdmin()};
  by("admin-next").onclick=()=>{adminPage++;loadAdmin()};
  by("manage").scrollIntoView();
}else load();
