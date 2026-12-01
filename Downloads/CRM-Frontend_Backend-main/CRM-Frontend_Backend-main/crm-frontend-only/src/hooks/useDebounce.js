import {useEffect,useState} from 'react'; export function useDebounce(v,d=350){const[x,setX]=useState(v);useEffect(()=>{const t=setTimeout(()=>setX(v),d);return()=>clearTimeout(t)},[v,d]);return x}
