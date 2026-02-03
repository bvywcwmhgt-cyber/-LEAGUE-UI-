export function el(tag, props={}, children=[]){
  const node = document.createElement(tag);
  for(const [k,v] of Object.entries(props||{})){
    if(v===null || v===undefined) continue;
    if(k==='class') node.className = v;
    else if(k==='style') node.setAttribute('style', v);
    else if(k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if(k in node) node[k] = v;
    else node.setAttribute(k, v);
  }
  const kids = Array.isArray(children) ? children : [children];
  for(const c of kids){
    if(c===null || c===undefined) continue;
    node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return node;
}
export function cls(...xs){ return xs.filter(Boolean).join(' '); }
