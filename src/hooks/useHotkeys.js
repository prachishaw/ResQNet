import {useEffect} from 'react';
export function useHotkeys(combo,callback){useEffect(()=>{const fn=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()===combo.toLowerCase()){e.preventDefault();callback()}};window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn)},[combo,callback])}
