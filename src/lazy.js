// Adds table rows in small batches while the user scrolls, so big sheets and CSV files open at once.
export function lazyRows(tbody,scroller,total,make,batch=120){
  let n=0;
  const sentinel=document.createElement("tr"),td=document.createElement("td");
  td.colSpan=200;td.style.cssText="height:1px;border:0;padding:0;min-width:0";sentinel.append(td);
  const io=new IntersectionObserver(es=>{if(es[0]&&es[0].isIntersecting){io.unobserve(sentinel);more()}},{root:scroller,rootMargin:"700px"});
  function more(){
    sentinel.remove();const end=Math.min(total,n+batch),f=document.createDocumentFragment();
    for(;n<end;n++)f.append(make(n));
    tbody.append(f);
    if(n<total){tbody.append(sentinel);io.observe(sentinel)}else io.disconnect();
  }
  more();
  return {destroy(){io.disconnect()}};
}
