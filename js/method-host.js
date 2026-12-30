(()=>{
 const ids=Array.from({length:6},(_,i)=>"scene_0"+(i+1));
 const api=MethodExplorer.mount("#method-explorer",{scene:ids[0],scenes:ids,assetRoot:"assets/method-explorer/",zoomLevel:2,autoplay:false,autoplayInterval:2000});
 const root=$(".me"), strip=$(".me-scenes-list"), scenes=$(".me-scenes");
 root.setAttribute("aria-labelledby","explorerTitle");
 $(".me-header").remove();
 const note=$(".me-note"),stats=$(".me-stats");
 $(".me-body").after(scenes);
 scenes.after(stats,note);
 note.remove();
 $(".me-credit").remove();
 const dialog=document.createElement('dialog');
 dialog.id='lensDialog';
 dialog.setAttribute('aria-label','Local zoom');
 dialog.innerHTML='<button class="dismiss">Close</button>';
 root.append(dialog);
 dialog.append($('.me-zoom'));
 dialog.querySelector('button').onclick=()=>dialog.close();
 dialog.onkeydown=e=>e.stopPropagation();
 const focusBtn=document.createElement('button');
 focusBtn.textContent='Zoom in';
 focusBtn.className='openLens';
 $('.me-stagewrap').append(focusBtn);
 function openLens(){api.pause();dialog.showModal()}
 focusBtn.onclick=()=>{ $('.me-chip[data-me-chip="focus"]').click(); openLens() };
 $('.me-stage').addEventListener('inspectRegion',openLens);
 // Reserve the tallest explanation at this width, including after font changes.
 const textBlock=document.createElement('div');
 textBlock.className='stepCopy';
 $('.me-sentence').before(textBlock);
 textBlock.append($('.me-sentence'),$('.me-detail'));
 function fitCopy(){
   const probe=textBlock.cloneNode(true);
   probe.removeAttribute('style');
   probe.style.cssText='position:absolute;visibility:hidden;width:'+textBlock.getBoundingClientRect().width+'px';
   probe.setAttribute('aria-hidden','true');
   textBlock.after(probe);
   textBlock.style.minHeight=Math.ceil(Math.max(...MethodExplorer.steps.map(step=>{
     probe.firstElementChild.textContent=step.sentence;
     probe.lastElementChild.textContent=step.detail;
     return probe.getBoundingClientRect().height;
   })))+'px';
   probe.remove();
 }
 new ResizeObserver(fitCopy).observe($('.me-body'));
 document.fonts.ready.then(fitCopy);
 $(".me-panel").append($(".me-controls"));
 function reveal(){
 const item=strip.querySelector('[aria-pressed="true"]');
 strip.scrollLeft=item.offsetLeft-(strip.clientWidth-item.offsetWidth)/2;
 }
 strip.addEventListener("click",reveal);
 for(const button of all(".methodJump")){
 button.onclick=()=>{
   const id=button.dataset.methodScene;
   api.setScene(id);api.reset();api.setStep(id==="scene_05"?2:3);
   api.setZoomLevel(3);reveal();
   $('.me-rail-btn[aria-current="step"]').focus({preventScroll:true});
   $("#explorer").scrollIntoView({block:"start",behavior:"instant"});
 };
 }
 document.addEventListener("visibilitychange",()=>{if(document.hidden)api.pause()});
 document.addEventListener("play",()=>api.pause(),true);
 new IntersectionObserver(entries=>{if(!entries.at(-1).isIntersecting)api.pause()}).observe(root);
})();

