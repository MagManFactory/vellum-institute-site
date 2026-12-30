(() => {
  const form=document.getElementById('release-notify-form');
  if(!form||!window.fetch)return;
  const status=document.getElementById('release-notify-status');
  const button=form.querySelector('button[type=submit]');
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(!form.reportValidity()||button.disabled)return;
    button.disabled=true;status.textContent='Recording your request…';status.dataset.state='working';
    try{
      const response=await fetch(form.action,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form))),credentials:'same-origin',cache:'no-store'});
      const result=await response.json();
      if(response.status===429){status.textContent='Too many requests from this network. Please wait up to one minute and try again.';status.dataset.state='error';return;}
      if(!response.ok||result.ok!==true)throw new Error('recording_failed');
      form.reset();status.textContent='Your release-notification request is recorded, pending email verification. You have not joined The Vellum Brief or any other mailing list.';status.dataset.state='success';
    }catch{
      status.textContent='We could not record your request. Please try again in a moment.';status.dataset.state='error';
    }finally{button.disabled=false;}
  });
})();
